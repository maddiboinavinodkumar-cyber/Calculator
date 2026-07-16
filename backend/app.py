from flask import Flask, request, jsonify, send_from_directory
import os
import ast
import math
import operator
import re
from database import (
    initialize_db, add_history, get_history, delete_history_item, 
    clear_all_history, toggle_favorite, toggle_pinned, get_statistics
)

app = Flask(__name__, static_folder='../frontend', static_url_path='')

# Global CORS headers for developers running client/server separately
@app.after_request
def after_request(response):
    response.headers.add('Access-Control-Allow-Origin', '*')
    response.headers.add('Access-Control-Allow-Headers', 'Content-Type,Authorization')
    response.headers.add('Access-Control-Allow-Methods', 'GET,PUT,POST,DELETE,OPTIONS')
    return response

# Initialize the SQLite database on startup
initialize_db()

# --- SAFE EXPRESSION EVALUATION LOGIC ---

operators = {
    ast.Add: operator.add,
    ast.Sub: operator.sub,
    ast.Mult: operator.mul,
    ast.Div: operator.truediv,
    ast.Mod: operator.mod,
    ast.USub: operator.neg,
    ast.UAdd: lambda x: x
}

constants = {
    'pi': math.pi,
    'e': math.e
}

def safe_factorial(x):
    try:
        val = int(x)
    except Exception:
        raise ValueError("Factorial argument must be an integer")
    if val < 0:
        raise ValueError("Factorial of negative numbers is undefined")
    if val > 1000:
        raise ValueError("Factorial argument too large (max 1000)")
    return math.factorial(val)

def safe_cbrt(x):
    if x >= 0:
        return x ** (1/3)
    else:
        return -(abs(x) ** (1/3))

def safe_pow(x, y):
    if abs(y) > 100000:
        raise ValueError("Exponent too large (max 100000)")
    if abs(x) > 10000 and y > 100:
        raise ValueError("Power operation overflow")
    try:
        return x ** y
    except OverflowError:
        raise ValueError("Result too large (overflow)")

# Apply safety wrapper on Power operation
operators[ast.Pow] = safe_pow

def get_functions(mode="rad"):
    is_deg = (mode == "deg")
    
    # Helper wrappers to handle degree/radian conversions
    def trig_wrap(fn):
        return lambda x: fn(math.radians(x) if is_deg else x)
        
    def inv_trig_wrap(fn):
        return lambda x: math.degrees(fn(x)) if is_deg else fn(x)
        
    def safe_cot(x):
        val = math.radians(x) if is_deg else x
        tan_val = math.tan(val)
        if tan_val == 0:
            raise ZeroDivisionError("Cotangent division by zero")
        return 1 / tan_val

    def safe_sec(x):
        val = math.radians(x) if is_deg else x
        cos_val = math.cos(val)
        if cos_val == 0:
            raise ZeroDivisionError("Secant division by zero (undefined)")
        return 1 / cos_val

    def safe_cosec(x):
        val = math.radians(x) if is_deg else x
        sin_val = math.sin(val)
        if sin_val == 0:
            raise ZeroDivisionError("Cosecant division by zero (undefined)")
        return 1 / sin_val

    return {
        'sin': trig_wrap(math.sin),
        'cos': trig_wrap(math.cos),
        'tan': trig_wrap(math.tan),
        'cot': safe_cot,
        'sec': safe_sec,
        'cosec': safe_cosec,
        'asin': inv_trig_wrap(math.asin),
        'acos': inv_trig_wrap(math.acos),
        'atan': inv_trig_wrap(math.atan),
        'sqrt': math.sqrt,
        'cbrt': safe_cbrt,
        'log': math.log10,
        'ln': math.log,
        'abs': abs,
        'fact': safe_factorial,
        'factorial': safe_factorial
    }

def eval_node(node, funcs):
    if isinstance(node, ast.Expression):
        return eval_node(node.body, funcs)
    elif isinstance(node, ast.Num): # Python < 3.8
        return node.n
    elif isinstance(node, ast.Constant): # Python >= 3.8
        if isinstance(node.value, (int, float)):
            return node.value
        raise TypeError(f"Unsupported constant type: {type(node.value).__name__}")
    elif isinstance(node, ast.BinOp):
        op_type = type(node.op)
        if op_type not in operators:
            raise TypeError(f"Unsupported binary operator: {op_type.__name__}")
        left = eval_node(node.left, funcs)
        right = eval_node(node.right, funcs)
        return operators[op_type](left, right)
    elif isinstance(node, ast.UnaryOp):
        op_type = type(node.op)
        if op_type not in operators:
            raise TypeError(f"Unsupported unary operator: {op_type.__name__}")
        operand = eval_node(node.operand, funcs)
        return operators[op_type](operand)
    elif isinstance(node, ast.Name):
        name = node.id
        if name in constants:
            return constants[name]
        raise NameError(f"Undefined constant: {name}")
    elif isinstance(node, ast.Call):
        if not isinstance(node.func, ast.Name):
            raise TypeError("Unsupported function call syntax")
        func_name = node.func.id
        if func_name not in funcs:
            raise NameError(f"Undefined function: {func_name}")
        args = [eval_node(arg, funcs) for arg in node.args]
        return funcs[func_name](*args)
    else:
        raise TypeError(f"Unsupported operation node: {type(node).__name__}")

def extract_operators(expression):
    found = []
    # Search for functions
    funcs_list = ['sin', 'cos', 'tan', 'cot', 'sec', 'cosec', 'asin', 'acos', 'atan', 'sqrt', 'cbrt', 'log', 'ln', 'abs', 'fact']
    for func in funcs_list:
        if func in expression:
            found.append(func)
            
    # Search for mathematical operators
    ops = {
        '**': '**',
        '^': '^',
        '+': '+',
        '-': '-',
        '*': '*',
        '/': '/',
        '%': '%'
    }
    
    # Strip functions first to avoid matching inside them
    expr_copy = expression
    for func in funcs_list:
        expr_copy = expr_copy.replace(func, '')
        
    for op_key, op_val in ops.items():
        if op_key in expr_copy:
            found.append(op_val)
            expr_copy = expr_copy.replace(op_key, '')
            
    return ','.join(found)

def safe_eval(expr_str, mode="rad"):
    # 1. Display character replacement & operator parsing
    expr_str = expr_str.replace('^', '**')
    expr_str = expr_str.replace('×', '*')
    expr_str = expr_str.replace('÷', '/')
    expr_str = expr_str.replace('π', 'pi')
    
    # 2. Percentage preprocessing
    # e.g., "50%" -> "(50/100)", and "(5+5)%" -> "(5+5)/100"
    expr_str = re.sub(r'(\d+(?:\.\d+)?)%', r'(\1/100)', expr_str)
    expr_str = re.sub(r'(\))%', r'\1/100', expr_str)
    
    # Clean spacing around operators
    expr_str = expr_str.strip()
    if not expr_str:
        raise ValueError("Expression is empty")
        
    # 3. Parse AST tree
    try:
        tree = ast.parse(expr_str, mode='eval')
    except SyntaxError as e:
        raise ValueError(f"Invalid math syntax: {str(e)}")
        
    # 4. Evaluate safely
    funcs = get_functions(mode)
    result = eval_node(tree, funcs)
    
    if isinstance(result, float):
        if math.isnan(result):
            raise ValueError("Result is undefined (NaN)")
        if math.isinf(result):
            raise ValueError("Result overflow (Infinity)")
        if result.is_integer():
            return int(result)
        # Prevent binary representation issues like 0.30000000000000004
        return round(result, 12)
    return result

# --- API ROUTING ---

# Page routes
@app.route('/')
def index():
    return send_from_directory(app.static_folder, 'index.html')

# Prevent favicon 404 log errors
@app.route('/favicon.ico')
def favicon():
    return '', 204

# Core calculation endpoint
@app.route('/calculate', methods=['POST'])
def calculate():
    data = request.get_json() or {}
    expression = data.get('expression', '')
    mode = data.get('mode', 'rad') # 'rad' or 'deg'
    
    if not expression:
        return jsonify({'error': 'Expression is empty'}), 400
        
    try:
        result = safe_eval(expression, mode)
        # Log into SQLite history database
        operators_used = extract_operators(expression)
        db_id = add_history(expression, str(result), operators_used)
        
        return jsonify({
            'id': db_id,
            'expression': expression,
            'result': str(result)
        })
    except ZeroDivisionError:
        return jsonify({'error': 'Division by zero'}), 400
    except ValueError as e:
        return jsonify({'error': str(e)}), 400
    except Exception as e:
        return jsonify({'error': f"Evaluation error: {str(e)}"}), 400

# Get calculation history (supports search & filter)
@app.route('/history', methods=['GET'])
def get_history_api():
    search = request.args.get('q', None)
    favorites_only = request.args.get('favorites', 'false').lower() == 'true'
    try:
        history = get_history(search_query=search, only_favorites=favorites_only)
        return jsonify(history)
    except Exception as e:
        return jsonify({'error': str(e)}), 500

# Clear all history
@app.route('/history', methods=['DELETE'])
def clear_history_api():
    try:
        clear_all_history()
        return jsonify({'message': 'All history cleared successfully'})
    except Exception as e:
        return jsonify({'error': str(e)}), 500

# Delete specific history item
@app.route('/history/<int:item_id>', methods=['DELETE'])
def delete_history_item_api(item_id):
    try:
        success = delete_history_item(item_id)
        if success:
            return jsonify({'message': f'History item {item_id} deleted'})
        return jsonify({'error': 'Item not found'}), 404
    except Exception as e:
        return jsonify({'error': str(e)}), 500

# Toggle Favorite status
@app.route('/history/<int:item_id>/favorite', methods=['POST'])
def toggle_favorite_api(item_id):
    try:
        is_fav = toggle_favorite(item_id)
        return jsonify({'id': item_id, 'is_favorite': is_fav})
    except Exception as e:
        return jsonify({'error': str(e)}), 500

# Toggle Pinned status
@app.route('/history/<int:item_id>/pin', methods=['POST'])
def toggle_pin_api(item_id):
    try:
        is_pin = toggle_pinned(item_id)
        return jsonify({'id': item_id, 'is_pinned': is_pin})
    except Exception as e:
        return jsonify({'error': str(e)}), 500

# Get Statistics and Dashboard counts
@app.route('/history/stats', methods=['GET'])
def get_stats_api():
    try:
        stats = get_statistics()
        return jsonify(stats)
    except Exception as e:
        return jsonify({'error': str(e)}), 500

if __name__ == '__main__':
    # Running locally on port 5000
    app.run(host='0.0.0.0', port=5000, debug=True)
