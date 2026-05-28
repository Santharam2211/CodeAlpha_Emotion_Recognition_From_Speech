# Emotion Recognition from Speech

A full-stack application that leverages Deep Learning to predict emotion from speech audio. 
Trained on the RAVDESS dataset, using an LSTM backend via Flask and a sleek Frontend using React.

## Folder Structure

```
d:\MiniProject\Machine Learning Models\emotion_recognition_from_speech\
├── backend/
│   ├── app.py               # Flask application with /predict endpoint
│   ├── train.py             # Script to extract RAVDESS features, train LSTM, save model
│   ├── requirements.txt     # Python dependencies
│   ├── model.h5             # (Generated) Trained Keras model
│   └── encoder.pkl          # (Generated) Scikit-learn label encoder
├── frontend/
│   ├── package.json         # React dependencies
│   ├── src/
│   │   ├── App.js           # Main React App with UI and upload/record Logic
│   │   ├── index.css        # Premium Glassmorphism and Dark Mode Styles
│   │   └── index.js         # React Entry Point
│   └── public/
└── kagglehub/               # External datasets folder with RAVDESS audio
```

## Installation Steps & Setup

### 1. Model Training (Backend)
To successfully run predictions, you first need to extract the features and train the neural network model:
1. Open up a terminal.
2. Navigate to the backend folder:
   `cd backend`
3. Create a python virtual environment:
   `python -m venv venv`
4. Activate the virtual environment (on Windows):
   `.\venv\Scripts\activate`
5. Install the dependencies (uses Torch instead of Tensorflow for maximum compatibility):
   `pip install torch`
   `pip install -r requirements.txt`
6. Run the training script:
   `python train.py`
   *(Note: Training may take a significant amount of time depending on your computer's resources. It creates `model.h5` and `encoder.pkl` once complete.)*

### 2. Run the Backend API
1. While still inside the `backend` folder and with your virtual environment activated (`.\venv\Scripts\activate`), run:
   `python app.py`
2. The Flask API will start on `http://localhost:5000`.

### 3. Run the Frontend 
1. Open a new terminal.
2. Navigate to the frontend folder:
   `cd frontend`
3. If not already installed, run:
   `npm install`
4. Start the React app:
   `npm start`

---

## Technical Details

- **Deep Learning Model**: Utilizes LSTM layers optimized for sequential inputs like MFCCs (Mel-frequency cepstral coefficients) from audio, adding Dropouts for regularization and returning categorical emotion predictions.
- **Librosa Profiling**: Features are extracted correctly into 40 MFCC bands mapping frequencies closely mimicking human auditory system, then averaged across frames and scaled correctly.
- **Dynamic Frontend Styling**: Features native browser microphone capturing with `MediaRecorder` API allowing on-the-spot recordings while showcasing pure visual elegance via a dark-mode, glassmorphism-based aesthetic utilizing the installed Lucide-react package.
