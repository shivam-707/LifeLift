import React, { useRef, useState, useEffect, useCallback } from 'react';
import { CameraIcon, UploadIcon, CheckIcon, AlertIcon } from './Icons';
import './CamScanner.css';

let tesseractPromise = null;
const getTesseract = () => {
  if (!tesseractPromise) {
    tesseractPromise = import('tesseract.js');
  }
  return tesseractPromise;
};

const STATE = {
  CAMERA: 'camera',
  UPLOADING: 'uploading',
  OCR: 'ocr',
  RESULT: 'result',
  ERROR: 'error',
};

const CamScanner = ({ onResult, onClose }) => {
  const videoRef = useRef(null);
  const canvasRef = useRef(null);
  const streamRef = useRef(null);
  const fileRef = useRef(null);

  const [phase, setPhase] = useState(STATE.CAMERA);
  const [ocrProgress, setOcrProgress] = useState(0);
  const [ocrText, setOcrText] = useState('');
  const [errorMsg, setErrorMsg] = useState('');
  const [capturedImg, setCapturedImg] = useState(null);

  const startCamera = useCallback(async () => {
    try {
      const constraints = {
        video: {
          facingMode: { ideal: 'environment' },
          width: { ideal: 1280 },
          height: { ideal: 720 },
        },
      };
      const stream = await navigator.mediaDevices.getUserMedia(constraints);
      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play();
      }
      setPhase(STATE.CAMERA);
    } catch (err) {
      console.warn('Camera unavailable:', err.message);
      setPhase(STATE.UPLOADING);
    }
  }, []);

  const runOCR = useCallback(async (imageSource) => {
    setPhase(STATE.OCR);
    setOcrProgress(0);

    try {
      const { createWorker } = await getTesseract();

      const worker = await createWorker('eng', 1, {
        logger: (m) => {
          if (m.status === 'recognizing text') {
            setOcrProgress(Math.round(m.progress * 100));
          }
        },
      });

      const { data: { text } } = await worker.recognize(imageSource);
      await worker.terminate();

      const cleaned = text
        .replace(/[ \t]+/g, ' ')
        .replace(/\n{3,}/g, '\n\n')
        .trim();

      setOcrText(cleaned);
      setPhase(STATE.RESULT);
    } catch (err) {
      console.error('OCR failed:', err);
      setErrorMsg('OCR failed. Try a clearer photo or paste the text manually.');
      setPhase(STATE.ERROR);
    }
  }, []);

  useEffect(() => {
    startCamera();
    return () => {
      streamRef.current?.getTracks().forEach((t) => t.stop());
    };
  }, [startCamera]);

  const capture = useCallback(() => {
    const video = videoRef.current;
    const canvas = canvasRef.current;
    if (!video || !canvas) return;

    canvas.width = video.videoWidth || 1280;
    canvas.height = video.videoHeight || 720;
    canvas.getContext('2d').drawImage(video, 0, 0, canvas.width, canvas.height);

    const dataUrl = canvas.toDataURL('image/jpeg', 0.92);
    setCapturedImg(dataUrl);

    streamRef.current?.getTracks().forEach((t) => t.stop());
    runOCR(dataUrl);
  }, [runOCR]);

  const handleFileChange = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (ev) => {
      const dataUrl = ev.target.result;
      setCapturedImg(dataUrl);
      runOCR(dataUrl);
    };
    reader.readAsDataURL(file);
  };

  const retake = () => {
    setCapturedImg(null);
    setOcrText('');
    setOcrProgress(0);
    startCamera();
  };

  const confirm = () => {
    const cleaned = ocrText.trim();
    if (cleaned) onResult(cleaned);
    onClose();
  };

  return (
    <div className="cs-overlay" role="dialog" aria-modal="true" aria-label="Ingredient camera scanner">
      <div className="cs-header">
        <span className="cs-title" style={{ display: 'inline-flex', alignItems: 'center', gap: '8px' }}>
          <CameraIcon size={16} />
          <span>Scan Ingredients</span>
        </span>
        <button className="cs-close" onClick={onClose} aria-label="Close scanner">✕</button>
      </div>

      {phase === STATE.CAMERA && (
        <div className="cs-camera-wrap">
          <video ref={videoRef} className="cs-video" playsInline muted autoPlay />
          <div className="cs-guide" aria-hidden="true">
            <div className="cs-guide__corner cs-guide__corner--tl" />
            <div className="cs-guide__corner cs-guide__corner--tr" />
            <div className="cs-guide__corner cs-guide__corner--bl" />
            <div className="cs-guide__corner cs-guide__corner--br" />
            <span className="cs-guide__hint">Frame the ingredient list</span>
          </div>

          <div className="cs-actions">
            <button className="cs-btn cs-btn--ghost" onClick={onClose}>Cancel</button>
            <button className="cs-btn cs-btn--capture" onClick={capture} aria-label="Capture photo">
              <span className="cs-shutter" />
            </button>
            <button className="cs-btn cs-btn--ghost" onClick={() => fileRef.current?.click()}>
              Upload
            </button>
          </div>
        </div>
      )}

      {phase === STATE.UPLOADING && (
        <div className="cs-center">
          <div className="cs-upload-icon"><UploadIcon size={28} /></div>
          <p className="cs-upload-msg">
            Camera not available on this device.<br />
            Upload a photo of the ingredient label instead.
          </p>
          <button className="cs-btn cs-btn--primary" onClick={() => fileRef.current?.click()}>
            Choose photo
          </button>
          <button className="cs-btn cs-btn--ghost cs-mt" onClick={onClose}>Cancel</button>
        </div>
      )}

      {phase === STATE.OCR && (
        <div className="cs-center">
          {capturedImg && (
            <img src={capturedImg} className="cs-preview-img" alt="Captured label" />
          )}
          <div className="cs-ocr-status">
            <div className="cs-ocr-spinner" />
            <p className="cs-ocr-label">Reading text… {ocrProgress}%</p>
            <div className="cs-progress-bar">
              <div className="cs-progress-fill" style={{ width: `${ocrProgress}%` }} />
            </div>
          </div>
        </div>
      )}

      {phase === STATE.RESULT && (
        <div className="cs-result">
          {capturedImg && (
            <img src={capturedImg} className="cs-preview-img" alt="Captured label" />
          )}
          <div className="cs-result-body">
            <p className="cs-result-label" style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
              <CheckIcon size={15} />
              <span>Text extracted — review and edit if needed:</span>
            </p>
            <textarea
              className="cs-textarea"
              value={ocrText}
              onChange={(e) => setOcrText(e.target.value)}
              rows={8}
              spellCheck={false}
              placeholder="Extracted ingredient text will appear here…"
            />
            <div className="cs-result-actions">
              <button className="cs-btn cs-btn--ghost" onClick={retake}>Retake</button>
              <button
                className="cs-btn cs-btn--primary"
                onClick={confirm}
                disabled={!ocrText.trim()}
              >
                Use this text →
              </button>
            </div>
          </div>
        </div>
      )}

      {phase === STATE.ERROR && (
        <div className="cs-center">
          <div className="cs-error-icon"><AlertIcon size={28} /></div>
          <p className="cs-error-msg">{errorMsg}</p>
          <button className="cs-btn cs-btn--primary" onClick={retake}>Try again</button>
          <button className="cs-btn cs-btn--ghost cs-mt" onClick={onClose}>Cancel</button>
        </div>
      )}

      <canvas ref={canvasRef} className="cs-hidden-canvas" aria-hidden="true" />
      <input
        ref={fileRef}
        type="file"
        accept="image/*"
        capture="environment"
        className="cs-hidden-input"
        onChange={handleFileChange}
        aria-hidden="true"
      />
    </div>
  );
};

export default CamScanner;
