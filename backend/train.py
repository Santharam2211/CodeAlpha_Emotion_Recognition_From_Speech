import os
# Configure keras to use torch because tensorflow is unsupported on Python 3.14
os.environ["KERAS_BACKEND"] = "torch"
import librosa
import numpy as np
from sklearn.model_selection import train_test_split
from sklearn.preprocessing import LabelEncoder
from keras.models import Sequential
from keras.layers import Dense, LSTM, Dropout, BatchNormalization
from keras.utils import to_categorical
import pickle

# Configuration
DATASET_PATH = r"d:\MiniProject\Machine Learning Models\emotion_recognition_from_speech\kagglehub\datasets\uwrfkaggler\ravdess-emotional-speech-audio\versions\1\audio_speech_actors_01-24"
MODEL_SAVE_PATH = "model.h5"
ENCODER_SAVE_PATH = "encoder.pkl"

# Emotion map from RAVDESS filename specification
# 01 = neutral, 02 = calm, 03 = happy, 04 = sad, 05 = angry, 06 = fearful, 07 = disgust, 08 = surprised
EMOTION_MAP = {
    '01': 'Neutral',
    '02': 'Calm',
    '03': 'Happy',
    '04': 'Sad',
    '05': 'Angry',
    '06': 'Fearful',
    '07': 'Disgust',
    '08': 'Surprised'
}

def extract_feature(file_name):
    """
    Extracts MFCC features from an audio file.
    """
    try:
        X, sample_rate = librosa.load(file_name, sr=22050)
        # 40 MFCCs as standard for speech recognition
        mfccs = librosa.feature.mfcc(y=X, sr=sample_rate, n_mfcc=40)
        mfccs_scaled = np.mean(mfccs.T, axis=0)
        return mfccs_scaled
    except Exception as e:
        print(f"Error encountered while parsing file: {file_name} -> {e}")
        return None

def build_lstm_model(input_shape, num_classes):
    """
    Builds the LSTM model architecture.
    """
    model = Sequential([
        LSTM(128, return_sequences=True, input_shape=input_shape),
        Dropout(0.3),
        LSTM(64, return_sequences=False),
        Dropout(0.3),
        Dense(64, activation='relu'),
        BatchNormalization(),
        Dense(num_classes, activation='softmax')
    ])
    
    model.compile(
        loss='categorical_crossentropy', 
        optimizer='adam', 
        metrics=['accuracy']
    )
    return model

if __name__ == "__main__":
    X = []
    Y = []
    
    print("Starting Feature Extraction...")
    if not os.path.exists(DATASET_PATH):
        print(f"Dataset path {DATASET_PATH} not found. Please ensure RAVDESS is downloaded properly.")
        exit(1)

    for actor_dir in os.listdir(DATASET_PATH):
        actor_path = os.path.join(DATASET_PATH, actor_dir)
        if os.path.isdir(actor_path):
            for file in os.listdir(actor_path):
                if file.endswith('.wav'):
                    file_path = os.path.join(actor_path, file)
                    # Example filename: 03-01-05-01-02-01-01.wav
                    # Split by dash and get 3rd element (index 2)
                    parts = file.split('-')
                    if len(parts) >= 3:
                        emotion_code = parts[2]
                        emotion = EMOTION_MAP.get(emotion_code)
                        
                        if emotion is not None:
                            feature = extract_feature(file_path)
                            if feature is not None:
                                X.append(feature)
                                Y.append(emotion)
    
    print(f"Extracted features for {len(X)} files.")
    
    X = np.array(X)
    Y = np.array(Y)
    
    # Expand dimensions for LSTM (samples, time_steps, features) -> (samples, 40, 1)
    X_lstm = np.expand_dims(X, -1)
    
    # Encode labels
    encoder = LabelEncoder()
    Y_encoded = encoder.fit_transform(Y)
    Y_cat = to_categorical(Y_encoded)
    
    # Train-test split
    X_train, X_test, y_train, y_test = train_test_split(X_lstm, Y_cat, test_size=0.2, random_state=42)
    
    print(f"Data split: {len(X_train)} training samples, {len(X_test)} testing samples.")
    
    num_classes = Y_cat.shape[1]
    input_shape = (X_train.shape[1], X_train.shape[2])
    
    model = build_lstm_model(input_shape, num_classes)
    model.summary()
    
    print("Training model...")
    history = model.fit(
        X_train, y_train, 
        batch_size=32, 
        epochs=70, 
        validation_data=(X_test, y_test)
    )
    
    # Evaluate
    loss, acc = model.evaluate(X_test, y_test)
    print(f"Final Test Accuracy: {acc*100:.2f}%")
    
    # Save model and encoder
    model.save(MODEL_SAVE_PATH)
    print(f"Model saved to {MODEL_SAVE_PATH}")
    
    with open(ENCODER_SAVE_PATH, "wb") as f:
        pickle.dump(encoder, f)
    print(f"Label encoder saved to {ENCODER_SAVE_PATH}")
