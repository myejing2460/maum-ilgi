import React from 'react';

/**
 * 녹음 버튼 컴포넌트
 * @param {{ isRecording: boolean, onToggle: () => void }} props
 */
export default function RecordButton({ isRecording, onToggle }) {
  return (
    <button
      type="button"
      onClick={onToggle}
      className={`
        relative w-24 h-24 rounded-full flex items-center justify-center
        transition-all duration-200 shadow-lg active:scale-95
        ${isRecording
          ? 'bg-red-500 hover:bg-red-600 shadow-red-200'
          : 'bg-primary-600 hover:bg-primary-700 shadow-primary-200'
        }
      `}
      aria-label={isRecording ? '녹음 중지' : '녹음 시작'}
    >
      {isRecording && (
        <span className="absolute inset-0 rounded-full bg-red-400 animate-ping opacity-50" />
      )}
      <span className="text-white text-3xl z-10">
        {isRecording ? '⏹' : '🎙️'}
      </span>
    </button>
  );
}
