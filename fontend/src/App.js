import React, { useState, useRef, useEffect } from 'react';
import { 
  UploadCloud, 
  Mic, 
  Square, 
  Play, 
  Send, 
  RefreshCcw, 
  Activity,
  AlertCircle
} from 'lucide-react';
import './index.css';

function App() {
  const [activeTab, setActiveTab] = useState('upload'); // 'upload' or 'record'
  const [file, setFile] = useState(null);
  const [audioUrl, setAudioUrl] = useState(null);
  const [isRecording, setIsRecording] = useState(false);
  const [recordingTime, setRecordingTime] = useState(0);
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState(null);
  const [error, setError] = useState(null);
  
  const mediaRecorderRef = useRef(null);
  const audioChunksRef = useRef([]);
  const timerRef = useRef(null);
  const fileInputRef = useRef(null);

  // Tab switching handler
  const handleTabChange = (tab) => {
    setActiveTab(tab);
    resetState();
  };

  const resetState = () => {
    setFile(null);
    setAudioUrl(null);
    setResult(null);
    setError(null);
    setRecordingTime(0);
    audioChunksRef.current = [];
    if (isRecording) {
      stopRecording();
    }
  };

  // Upload Handlers
  const handleFileClick = () => {
    fileInputRef.current?.click();
  };

  const handleFileChange = (e) => {
    const selectedFile = e.target.files[0];
    if (selectedFile) {
      if (selectedFile.type.startsWith('audio/') || selectedFile.name.endsWith('.wav')) {
        setFile(selectedFile);
        setAudioUrl(URL.createObjectURL(selectedFile));
        setResult(null);
        setError(null);
      } else {
        setError('Please select a valid audio file (.wav, .mp3, etc.)');
      }
    }
  };

  const handleDragOver = (e) => {
    e.preventDefault();
  };

  const handleDrop = (e) => {
    e.preventDefault();
    const droppedFile = e.dataTransfer.files[0];
    if (droppedFile) {
      if (droppedFile.type.startsWith('audio/') || droppedFile.name.endsWith('.wav')) {
        setFile(droppedFile);
        setAudioUrl(URL.createObjectURL(droppedFile));
        setResult(null);
        setError(null);
      } else {
        setError('Please drop a valid audio file.');
      }
    }
  };

  // WAV Encoder helper for browser 'webm' MediaRecorder
  const audioBufferToWav = (buffer) => {
    const numChannels = buffer.numberOfChannels;
    const sampleRate = buffer.sampleRate;
    const format = 1; // PCM
    const bitDepth = 16;
    
    let result;
    if (numChannels === 2) {
      const left = buffer.getChannelData(0);
      const right = buffer.getChannelData(1);
      const length = left.length + right.length;
      result = new Float32Array(length);
      for (let i = 0, j = 0; i < left.length; i++) {
        result[j++] = left[i];
        result[j++] = right[i];
      }
    } else {
      result = buffer.getChannelData(0);
    }
    
    const bytesPerSample = bitDepth / 8;
    const blockAlign = numChannels * bytesPerSample;
    const wavBuffer = new ArrayBuffer(44 + result.length * bytesPerSample);
    const view = new DataView(wavBuffer);
    
    const writeString = (view, offset, string) => {
      for (let i = 0; i < string.length; i++) {
        view.setUint8(offset + i, string.charCodeAt(i));
      }
    };
    
    writeString(view, 0, 'RIFF');
    view.setUint32(4, 36 + result.length * bytesPerSample, true);
    writeString(view, 8, 'WAVE');
    writeString(view, 12, 'fmt ');
    view.setUint32(16, 16, true);
    view.setUint16(20, format, true);
    view.setUint16(22, numChannels, true);
    view.setUint32(24, sampleRate, true);
    view.setUint32(28, sampleRate * blockAlign, true);
    view.setUint16(32, blockAlign, true);
    view.setUint16(34, bitDepth, true);
    writeString(view, 36, 'data');
    view.setUint32(40, result.length * bytesPerSample, true);
    
    let offset = 44;
    for (let i = 0; i < result.length; i++, offset += 2) {
      const s = Math.max(-1, Math.min(1, result[i]));
      view.setInt16(offset, s < 0 ? s * 0x8000 : s * 0x7FFF, true);
    }
    
    return wavBuffer;
  };

  // Recording Handlers
  const startRecording = async () => {
    try {
      setResult(null);
      setError(null);
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const mediaRecorder = new MediaRecorder(stream);
      mediaRecorderRef.current = mediaRecorder;
      audioChunksRef.current = [];

      mediaRecorder.ondataavailable = (e) => {
        if (e.data.size > 0) {
          audioChunksRef.current.push(e.data);
        }
      };

      mediaRecorder.onstop = async () => {
        const audioBlob = new Blob(audioChunksRef.current, { type: 'audio/webm' });
        
        try {
          // Decode the WEBM blob to an AudioBuffer
          const arrayBuffer = await audioBlob.arrayBuffer();
          // Use standard AudioContext
          const audioContext = new (window.AudioContext || window.webkitAudioContext)();
          const audioBuffer = await audioContext.decodeAudioData(arrayBuffer);
          
          // Encode the AudioBuffer into a true 16-bit PCM WAV
          const wavBuffer = audioBufferToWav(audioBuffer);
          const wavBlob = new Blob([wavBuffer], { type: 'audio/wav' });
          const audioFile = new File([wavBlob], 'recording.wav', { type: 'audio/wav' });
          
          setFile(audioFile);
          setAudioUrl(URL.createObjectURL(wavBlob));
        } catch(e) {
          console.error("Audio processing failed", e);
          // Fallback
          const fallbackFile = new File([audioBlob], 'recording.wav', { type: 'audio/wav' });
          setFile(fallbackFile);
          setAudioUrl(URL.createObjectURL(audioBlob));
        }

        // Stop all tracks to release microphone
        stream.getTracks().forEach(track => track.stop());
      };

      mediaRecorder.start();
      setIsRecording(true);
      
      // Setup timer
      timerRef.current = setInterval(() => {
        setRecordingTime((prev) => prev + 1);
      }, 1000);
      
    } catch (err) {
      console.error(err);
      setError('Microphone access denied or not available.');
    }
  };

  const stopRecording = () => {
    if (mediaRecorderRef.current && isRecording) {
      mediaRecorderRef.current.stop();
      setIsRecording(false);
      clearInterval(timerRef.current);
    }
  };

  const formatTime = (seconds) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
  };

  // API Call handler
  const analyzeAudio = async () => {
    if (!file) {
      setError('Please provide an audio file first.');
      return;
    }

    setLoading(true);
    setError(null);
    setResult(null);

    const formData = new FormData();
    formData.append('audio', file);

    try {
      const response = await fetch('http://127.0.0.1:5000/predict', {
        method: 'POST',
        body: formData,
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || 'Server error occurred');
      }

      setResult(data);
    } catch (err) {
      console.error(err);
      setError(err.message || 'Failed to connect to the backend server. Is it running?');
    } finally {
      setLoading(false);
    }
  };

  // Emotion Emoji mapper
  const getEmotionEmoji = (emotion) => {
    const map = {
      'neutral': '😐',
      'calm': '😌',
      'happy': '😄',
      'sad': '😢',
      'angry': '😡',
      'fearful': '😨',
      'disgust': '🤢',
      'surprised': '😲'
    };
    return map[emotion.toLowerCase()] || '🤔';
  };

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
      if (isRecording) stopRecording();
      if (audioUrl) URL.revokeObjectURL(audioUrl);
    };
  }, []);

  return (
    <div className="app-container">
      <div className="glass-panel">
        <h1 className="title">Vocal Emotion API</h1>
        <p className="subtitle">AI-Powered Speech Emotion Recognition</p>

        <div className="tabs">
          <button 
            className={`tab-btn ${activeTab === 'upload' ? 'active' : ''}`}
            onClick={() => handleTabChange('upload')}
          >
            <UploadCloud size={18} /> Upload File
          </button>
          <button 
            className={`tab-btn ${activeTab === 'record' ? 'active' : ''}`}
            onClick={() => handleTabChange('record')}
          >
            <Mic size={18} /> Record Audio
          </button>
        </div>

        {activeTab === 'upload' ? (
          <div 
            className={`upload-zone ${file ? 'has-file' : ''}`}
            onClick={handleFileClick}
            onDragOver={handleDragOver}
            onDrop={handleDrop}
          >
            <input 
              type="file" 
              className="file-input" 
              ref={fileInputRef} 
              accept="audio/*" 
              onChange={handleFileChange}
            />
            {file ? (
              <div>
                <Activity className="upload-icon" />
                <p className="upload-text" style={{color: 'var(--text-main)', fontWeight: 500}}>
                  {file.name}
                </p>
                <p style={{fontSize: '0.8rem', color: 'var(--text-muted)'}}>
                  Click or drag to replace
                </p>
              </div>
            ) : (
              <div>
                <UploadCloud className="upload-icon" />
                <p className="upload-text">
                  Drag and drop your audio file here,<br/>
                  or click to browse
                </p>
              </div>
            )}
          </div>
        ) : (
          <div className="record-container">
            <button 
              className={`mic-button ${isRecording ? 'recording' : ''}`}
              onClick={isRecording ? stopRecording : startRecording}
            >
              {isRecording ? <Square size={32} /> : <Mic size={32} />}
            </button>
            <div className="record-status">
              {isRecording ? 'Recording in progress...' : (file ? 'Recording saved' : 'Click to start recording')}
            </div>
            {isRecording && (
              <div className="record-timer">
                {formatTime(recordingTime)}
              </div>
            )}
          </div>
        )}

        {audioUrl && !isRecording && (
          <div className="audio-preview">
            <audio controls src={audioUrl} />
            
            {!result && (
              <button 
                className="btn btn-primary" 
                onClick={analyzeAudio}
                disabled={loading}
              >
                {loading ? (
                  <><div className="spinner" /> Analyzing...</>
                ) : (
                  <><Activity size={20} /> Analyze Emotion</>
                )}
              </button>
            )}
          </div>
        )}

        {error && (
          <div className="error-box">
            <AlertCircle size={18} style={{verticalAlign: 'middle', marginRight: '8px'}} />
            {error}
          </div>
        )}

        {result && (
          <div className="result-box">
            <div className="result-emoji">
              {getEmotionEmoji(result.emotion)}
            </div>
            <div className="result-emotion">
              {result.emotion}
            </div>
            <div className="result-confidence">
              Confidence: {result.confidence}%
            </div>
            
            <button 
              className="btn btn-primary" 
              onClick={resetState}
              style={{marginTop: '1.5rem', background: 'rgba(255,255,255,0.1)'}}
            >
              <RefreshCcw size={18} /> Analyze Another
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

export default App;
