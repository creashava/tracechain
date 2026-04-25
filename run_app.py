import subprocess
import sys
import os
import time
import webbrowser

def run_app():
    backend_dir = os.path.join(os.path.dirname(os.path.abspath(__file__)), "backend")
    os.chdir(backend_dir)
    
    print("🚀 Starting AyurChain Unified Server...")
    print("📍 URL: http://localhost:8000")
    
    # Start the backend
    try:
        # Give it a second to start before opening browser
        proc = subprocess.Popen([sys.executable, "main.py"])
        
        time.sleep(2)
        webbrowser.open("http://localhost:8000")
        
        proc.wait()
    except KeyboardInterrupt:
        print("\n👋 Stopping AyurChain...")
        proc.terminate()

if __name__ == "__main__":
    run_app()
