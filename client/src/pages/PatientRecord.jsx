import React, { useState, useRef, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import api from '../api.js';
import RecordButton from '../components/RecordButton.jsx';

export default function PatientRecord() {
  const navigate = useNavigate();
  const [text, setText] = useState('');
  const [isRecording, setIsRecording] = useState(false);
  const [recordingTime, setRecordingTime] = useState(0);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  const mediaRecorderRef = useRef(null);
  const audioChunksRef = useRef([]);
  const audioBlobRef = useRef(null);
  const timerRef = useRef(null);
  const recognitionRef = useRef(null);

  const patientName = sessionStorage.getItem('patientName') || '임산부';
  const token = sessionStorage.getItem('token');

  // 인증 확인
  useEffect(() => {
    if (!token) navigate('/login', { replace: true });
  }, []);

  // Web Speech API 초기화
  useEffect(() => {
    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SpeechRecognition) return;

    const recognition = new SpeechRecognition();
    recognition.lang = 'ko-KR';
    recognition.continuous = true;
    recognition.interimResults = true;

    recognition.onresult = (e) => {
      let interim = '';
      let final = '';
      for (let i = e.resultIndex; i < e.results.length; i++) {
        const t = e.results[i][0].transcript;
        if (e.results[i].isFinal) final += t;
        else interim += t;
      }
      if (final) setText((prev) => prev + final);
    };

    recognitionRef.current = recognition;
    return () => recognition.abort();
  }, []);

  async function toggleRecording() {
    if (isRecording) {
      // 녹음 중지
      mediaRecorderRef.current?.stop();
      recognitionRef.current?.stop();
      clearInterval(timerRef.current);
      setIsRecording(false);
    } else {
      // 녹음 시작
      setError('');
      audioChunksRef.current = [];

      try {
        const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
        const recorder = new MediaRecorder(stream, { mimeType: 'audio/webm' });

        recorder.ondataavailable = (e) => {
          if (e.data.size > 0) audioChunksRef.current.push(e.data);
        };
        recorder.onstop = () => {
          audioBlobRef.current = new Blob(audioChunksRef.current, { type: 'audio/webm' });
          stream.getTracks().forEach((t) => t.stop());
        };

        recorder.start(1000);
        mediaRecorderRef.current = recorder;

        recognitionRef.current?.start();

        setRecordingTime(0);
        timerRef.current = setInterval(() => setRecordingTime((t) => t + 1), 1000);
        setIsRecording(true);
      } catch {
        setError('마이크 접근 권한이 필요합니다. 브라우저 설정을 확인해 주세요.');
      }
    }
  }

  async function handleSubmit(e) {
    e.preventDefault();

    if (!text.trim()) {
      setError('일기 내용을 입력하거나 녹음해 주세요.');
      return;
    }

    setSubmitting(true);
    setError('');

    try {
      const formData = new FormData();
      formData.append('text', text.trim());
      if (audioBlobRef.current) {
        formData.append('audio', audioBlobRef.current, 'recording.webm');
      }

      const { data } = await api.post('/api/upload', formData, {
        headers: { Authorization: `Bearer ${token}` },
      });

      // 결과 페이지로 전달
      navigate('/result', { state: { result: data } });
    } catch (err) {
      setError(err.response?.data?.error || '제출 중 오류가 발생했습니다. 잠시 후 다시 시도해 주세요.');
    } finally {
      setSubmitting(false);
    }
  }

  function formatTime(sec) {
    const m = String(Math.floor(sec / 60)).padStart(2, '0');
    const s = String(sec % 60).padStart(2, '0');
    return `${m}:${s}`;
  }

  return (
    <div className="min-h-screen bg-gradient-to-b from-primary-50 to-white pb-10">
      {/* 상단 헤더 */}
      <div className="bg-white border-b border-gray-100 px-6 py-4 flex items-center justify-between">
        <div>
          <h1 className="text-lg font-bold text-primary-700">마음일기</h1>
          <p className="text-xs text-gray-400">
            {new Date().toLocaleDateString('ko-KR', { year: 'numeric', month: 'long', day: 'numeric', weekday: 'short' })}
          </p>
        </div>
        <div className="text-right">
          <p className="text-sm font-medium text-gray-700">{patientName}</p>
          <button
            onClick={() => { sessionStorage.clear(); navigate('/login'); }}
            className="text-xs text-gray-400 hover:text-gray-600"
          >
            로그아웃
          </button>
        </div>
      </div>

      <div className="max-w-md mx-auto px-4 pt-8 space-y-6">
        {/* 인사 메시지 */}
        <div className="text-center">
          <p className="text-gray-600 text-lg">
            <span className="font-semibold text-primary-700">{patientName}</span>님,<br />
            오늘 하루 어떠셨나요?
          </p>
        </div>

        {/* 녹음 섹션 */}
        <div className="card text-center space-y-4">
          <p className="text-sm text-gray-500">
            {isRecording ? '말씀하시면 자동으로 텍스트로 변환됩니다.' : '버튼을 눌러 음성으로 일기를 남겨보세요.'}
          </p>

          <div className="flex flex-col items-center gap-3">
            <RecordButton isRecording={isRecording} onToggle={toggleRecording} />
            {isRecording && (
              <p className="text-red-500 text-sm font-medium animate-pulse">
                🔴 녹음 중 {formatTime(recordingTime)}
              </p>
            )}
            {!isRecording && audioBlobRef.current && (
              <p className="text-emerald-600 text-sm">✓ 녹음 완료 ({formatTime(recordingTime)})</p>
            )}
          </div>
        </div>

        {/* 텍스트 입력 */}
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="card">
            <label className="block text-sm font-medium text-gray-600 mb-2">
              오늘의 마음 기록
            </label>
            <textarea
              value={text}
              onChange={(e) => setText(e.target.value)}
              placeholder="오늘 느낀 감정, 몸 상태, 걱정되는 것들을 자유롭게 적어보세요..."
              className="w-full h-40 px-4 py-3 border border-gray-200 rounded-xl text-base resize-none focus:outline-none focus:ring-2 focus:ring-primary-400 focus:border-transparent"
            />
            <p className="text-right text-xs text-gray-400 mt-1">{text.length}자</p>
          </div>

          {error && (
            <p className="text-red-500 text-sm text-center bg-red-50 rounded-lg px-4 py-2">
              {error}
            </p>
          )}

          <button
            type="submit"
            disabled={submitting || !text.trim()}
            className="btn-primary w-full text-lg"
          >
            {submitting ? '분석 중...' : '일기 제출하기'}
          </button>
        </form>
      </div>
    </div>
  );
}
