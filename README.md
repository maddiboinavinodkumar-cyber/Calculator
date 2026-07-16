# 3D Smart Calculator

A premium, modern, and futuristic 3D web-based calculator application. Inspired by the **Apple Vision Pro spatial UI** and **Windows 11 Fluent Design**, it combines a frosted glassmorphic frontend with a secure, full-stack Python/Flask and SQLite backend.

---

## 🌟 Key Features

*   **Futuristic 3D Starfield**: Low-overhead rotating 3D particle universe in the background built using **Three.js** that responds dynamically to mouse movement.
*   **3D Card Parallax**: Smooth card tilt and shifting glass reflections animated with **GSAP** on hover.
*   **Safe Math Evaluator**: A secure mathematical expression parser in Python using the `ast` (Abstract Syntax Tree) module, preventing malicious code injection while supporting advanced operators and functions.
*   **Analytics Dashboard**: Sliding statistics panel presenting total calculations, operator distributions, and a custom interactive SVG weekly trend line chart.
*   **Persistent History Panel**: Drawer sliding in from the right to search, favorite, pin, delete, or clear calculations.
*   **Universal Exports**: Export your calculations history as **PDF Reports**, **CSV spreadsheets**, or **JSON files**.
*   **Voice Control & Speech Synthesis**: Talk to the calculator (Speech-to-Text) and hear calculations vocalized back to you (Text-to-Speech).
*   **Theme Options**: Toggle seamlessly between Futuristic Dark Glassmorphism and Clean Light Glassmorphism, or enable High Contrast accessibility mode.
*   **Keyboard Bindings**: Full standard keyboard mapping for fast operation.

---

## 📂 Project Structure

```
f:/project calculator/
├── backend/
│   ├── app.py           # Flask server, REST routes, and Safe AST parser
│   └── database.py      # SQLite connection logic & statistical aggregation
├── database/
│   └── calculator.db    # SQLite database (auto-generated at runtime)
├── frontend/
│   ├── index.html       # Web structure, slide panels, modal overlays
│   ├── style.css        # Glassmorphic, 3D button, and light theme CSS
│   └── app.js           # Three.js loops, GSAP bounds, Voice recognition, exports
├── requirements.txt     # Python backend dependencies
├── run.bat              # Windows setup and launch automation script
└── run.sh               # macOS/Linux setup and launch script
```

---

## 🚀 Quick Start

### For Windows Users (Recommended)
Double-click `run.bat` or run it in your terminal:
```powershell
.\run.bat
```
*This script will verify your Python path, configure a virtual environment, install requirements, and start the server.*

### For macOS/Linux Users
Make the script executable and run it:
```bash
chmod +x run.sh
./run.sh
```

### Manual Run
If you prefer running it manually:
1.  Install dependencies:
    ```bash
    pip install -r requirements.txt
    ```
2.  Start the server:
    ```bash
    python backend/app.py
    ```

Once started, open your browser and navigate to:
👉 **[http://localhost:5000](http://localhost:5000)**

---

## 🗣️ Voice Commands Guide

Click the **Microphone** icon on the top header of the calculator to begin voice control. Speak expressions naturally, for example:
*   *"seven multiplied by nine equals"* $\rightarrow$ evaluates `7 * 9`
*   *"square root of sixteen"* $\rightarrow$ types `sqrt(16)`
*   *"five plus cosine zero equal"* $\rightarrow$ evaluates `5 + cos(0)` (in your selected RAD/DEG mode)
*   *"clear"* $\rightarrow$ clears the screen

---

## 📡 API Endpoints

The Flask backend exposes the following REST APIs:

*   `GET /` : Serves the HTML frontend interface.
*   `GET /favicon.ico` : Returns `204 No Content` to avoid browser warnings.
*   `POST /calculate` : Evaluates expression payload safely.
    *   *Payload:* `{"expression": "sin(pi/2)", "mode": "rad"}`
*   `GET /history` : Retrieves calculation log (supports search `?q=` and favorites `?favorites=true`).
*   `DELETE /history` : Wipes all calculations from the DB.
*   `DELETE /history/<id>` : Deletes a single calculation by ID.
*   `POST /history/<id>/favorite` : Toggles favorite status.
*   `POST /history/<id>/pin` : Toggles pinned status (pins display at the top of the history list).
*   `GET /history/stats` : Returns analytics aggregates for the stats charts.
