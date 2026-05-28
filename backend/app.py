import os
# Configure keras to use torch because tensorflow is unsupported on Python 3.14
os.environ["KERAS_BACKEND"] = "torch"
import librosa
import numpy as np
from flask import Flask, request, jsonify
from flask_cors import CORS
from keras.models import load_model
import pickle

app = Flask(__name__)
# Enable CORS for all routes (to allow React frontend access)
CORS(app)

MODEL_PATH = "model.h5"
ENCODER_PATH = "encoder.pkl"

model = None
encoder = None

# Load model and encoder at startup if they exist
if os.path.exists(MODEL_PATH) and os.path.exists(ENCODER_PATH):
    print("Loading pre-trained model and label encoder...")
    model = load_model(MODEL_PATH)
    with open(ENCODER_PATH, "rb") as f:
        encoder = pickle.load(f)
    print("Model loaded successfully.")
else:
    print("Warning: model.h5 or encoder.pkl not found. Please run train.py first.")

def extract_feature(file_path):
    """
    Extracts MFCC features from an audio file exactly as done during training.
    """
    X, sample_rate = librosa.load(file_path, sr=22050)
    mfccs = librosa.feature.mfcc(y=X, sr=sample_rate, n_mfcc=40)
    mfccs_scaled = np.mean(mfccs.T, axis=0)
    return mfccs_scaled

@app.route('/predict', methods=['POST'])
def predict():
    if model is None or encoder is None:
        return jsonify({"error": "Model uninitialized. Train the model and start the backend again."}), 500
        
    if 'audio' not in request.files:
        return jsonify({"error": "No audio file provided in the request"}), 400
        
    audio_file = request.files['audio']
    if audio_file.filename == '':
        return jsonify({"error": "No audio file selected"}), 400
        
    # Save file temporarily to extract features
    temp_path = "temp_prediction_audio.wav"
    audio_file.save(temp_path)
    
    try:
        # Extract features
        features = extract_feature(temp_path)
        
        # Prepare shape for LSTM model
        features_lstm = np.expand_dims(np.array([features]), -1)
        
        # Predict
        predictions = model.predict(features_lstm)
        predicted_index = np.argmax(predictions, axis=1)
        
        # Reverse encode to get emotion label
        predicted_emotion = encoder.inverse_transform(predicted_index)[0]
        
        # Calculate confidence metric
        confidence = float(np.max(predictions) * 100)
        
        # Cleanup temp file
        if os.path.exists(temp_path):
            os.remove(temp_path)
            
        return jsonify({
            "emotion": predicted_emotion,
            "confidence": round(confidence, 2)
        })
        
    except Exception as e:
        if os.path.exists(temp_path):
            os.remove(temp_path)
        return jsonify({"error": str(e)}), 500

@app.route('/status', methods=['GET'])
def status():
    return jsonify({
        "status": "online",
        "model_loaded": model is not None
    })

if __name__ == '__main__':
    # Run the Flask API on port 5000
    app.run(debug=True, port=5000)
