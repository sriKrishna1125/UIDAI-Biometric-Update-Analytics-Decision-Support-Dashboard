from flask import Flask, jsonify, request, render_template
from data_engine import DataEngine
import os

app = Flask(__name__)

# Initialize Data Engine
DATA_PATH = r"D:\Hackathon 3\api_data_aadhar_biometric\api_data_aadhar_biometric"
print(f"Initializing app with DATA_PATH: {DATA_PATH}")
engine = DataEngine(DATA_PATH)

@app.route('/')
def index():
    return render_template('index.html')

@app.route('/api/summary')
def get_summary():
    try:
        state = request.args.get('state', 'All')
        print(f"Request: /api/summary?state={state}")
        summary = engine.get_summary(state=state)
        print(f"Response: {summary}")
        return jsonify(summary)
    except Exception as e:
        import traceback
        traceback.print_exc()
        return jsonify({"error": str(e)}), 500

@app.route('/api/trends')
def get_trends():
    try:
        state = request.args.get('state', 'All')
        return jsonify(engine.get_trends(state=state))
    except Exception as e:
        import traceback
        traceback.print_exc()
        return jsonify({"error": str(e)}), 500

@app.route('/api/geography')
def get_geography():
    try:
        state = request.args.get('state', 'All')
        return jsonify(engine.get_geography(state=state))
    except Exception as e:
        import traceback
        traceback.print_exc()
        return jsonify({"error": str(e)}), 500

@app.route('/api/preview')
def get_preview():
    try:
        state = request.args.get('state', 'All')
        return jsonify(engine.get_raw_data(state=state))
    except Exception as e:
        import traceback
        traceback.print_exc()
        return jsonify({"error": str(e)}), 500

@app.route('/api/filters')
def get_filters():
    try:
        states = sorted(engine.df['state'].unique().tolist())
        years = sorted(engine.df['year'].unique().tolist())
        return jsonify({
            "states": states,
            "years": years
        })
    except Exception as e:
        import traceback
        traceback.print_exc()
        return jsonify({"error": str(e)}), 500

if __name__ == '__main__':
    app.run(debug=True, port=5000)
