import React, { useEffect, useRef, useState } from 'react';
import { Pause, Play, RotateCcw, Volume2, VolumeX } from 'lucide-react';
import { recordFocusSession } from '../hooks/useAppData';
import type { FocusSession, Task } from '../types/models';
import { sendLocalNotification } from '../utils/notifications';

interface FocusViewProps {
  tasks: Task[];
  sessions: FocusSession[];
  initialTask: Task | null;
}

export const FocusView: React.FC<FocusViewProps> = ({ tasks, sessions, initialTask }) => {
  const [mode, setMode] = useState<'pomodoro' | 'stopwatch'>('pomodoro');
  const [pomoMinutes, setPomoMinutes] = useState(25);
  const [secondsLeft, setSecondsLeft] = useState(25 * 60);
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [running, setRunning] = useState(false);
  const [selectedTaskId, setSelectedTaskId] = useState<string>(initialTask?.id || '');
  const [noiseOn, setNoiseOn] = useState(false);

  const startedAtRef = useRef<number | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const noiseNodeRef = useRef<AudioNode | null>(null);

  useEffect(() => {
    if (initialTask) setSelectedTaskId(initialTask.id);
  }, [initialTask]);

  // Ambient brown-noise generator (100% offline via Web Audio API)
  const toggleNoise = () => {
    if (noiseOn) {
      try {
        noiseNodeRef.current?.disconnect();
        void audioCtxRef.current?.close();
      } catch {
        // ignore
      }
      noiseNodeRef.current = null;
      audioCtxRef.current = null;
      setNoiseOn(false);
      return;
    }

    try {
      const ctx = new AudioContext();
      const bufferSize = 2 * ctx.sampleRate;
      const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
      const output = buffer.getChannelData(0);
      let lastOut = 0.0;
      for (let i = 0; i < bufferSize; i++) {
        const white = Math.random() * 2 - 1;
        output[i] = (lastOut + 0.02 * white) / 1.02;
        lastOut = output[i];
        output[i] *= 0.25;
      }
      const source = ctx.createBufferSource();
      source.buffer = buffer;
      source.loop = true;
      source.connect(ctx.destination);
      source.start();
      audioCtxRef.current = ctx;
      noiseNodeRef.current = source;
      setNoiseOn(true);
    } catch {
      setNoiseOn(false);
    }
  };

  useEffect(() => {
    return () => {
      try {
        noiseNodeRef.current?.disconnect();
        void audioCtxRef.current?.close();
      } catch {
        // ignore
      }
    };
  }, []);

  useEffect(() => {
    if (!running) return;
    const id = window.setInterval(() => {
      if (mode === 'pomodoro') {
        setSecondsLeft((prev) => {
          if (prev <= 1) {
            setRunning(false);
            const endedAt = Date.now();
            const task = tasks.find((t) => t.id === selectedTaskId);
            void recordFocusSession({
              taskId: task?.id || null,
              taskTitle: task?.title || 'Pomodoro Focus',
              mode: 'pomodoro',
              durationMinutes: pomoMinutes,
              startedAt: startedAtRef.current || endedAt - pomoMinutes * 60000,
              endedAt,
            });
            void sendLocalNotification('Focus Complete!', `Completed ${pomoMinutes}m focus session.`);
            return pomoMinutes * 60;
          }
          return prev - 1;
        });
      } else {
        setElapsedSeconds((prev) => prev + 1);
      }
    }, 1000);
    return () => window.clearInterval(id);
  }, [running, mode, pomoMinutes, selectedTaskId, tasks]);

  const activeTasks = tasks.filter((t) => !t.deletedAt && t.status === 0);
  const displaySeconds = mode === 'pomodoro' ? secondsLeft : elapsedSeconds;
  const mins = String(Math.floor(displaySeconds / 60)).padStart(2, '0');
  const secs = String(displaySeconds % 60).padStart(2, '0');
  const progress =
    mode === 'pomodoro' ? 1 - secondsLeft / (pomoMinutes * 60) : (elapsedSeconds % 3600) / 3600;

  const totalTodayMinutes = sessions
    .filter((s) => new Date(s.startedAt).toDateString() === new Date().toDateString())
    .reduce((acc, s) => acc + s.durationMinutes, 0);

  const handleStopAndSaveStopwatch = async () => {
    setRunning(false);
    const minsWorked = Math.max(1, Math.round(elapsedSeconds / 60));
    const task = tasks.find((t) => t.id === selectedTaskId);
    if (elapsedSeconds >= 10) {
      await recordFocusSession({
        taskId: task?.id || null,
        taskTitle: task?.title || 'Stopwatch Focus',
        mode: 'stopwatch',
        durationMinutes: minsWorked,
        startedAt: startedAtRef.current || Date.now() - elapsedSeconds * 1000,
        endedAt: Date.now(),
      });
    }
    setElapsedSeconds(0);
  };

  return (
    <div className="flex-1 flex flex-col md:flex-row h-full min-w-0 bg-[var(--tt-bg-main)] pb-16 md:pb-0">
      <div className="flex-1 flex flex-col items-center justify-center p-6">
        {/* Mode Switcher */}
        <div className="flex items-center gap-1 p-1 rounded-xl bg-[var(--tt-bg-card)] border border-[var(--tt-border)] mb-6">
          {(['pomodoro', 'stopwatch'] as const).map((m) => (
            <button
              key={m}
              onClick={() => {
                setRunning(false);
                setMode(m);
                setSecondsLeft(pomoMinutes * 60);
                setElapsedSeconds(0);
              }}
              className={`px-4 py-1.5 rounded-lg text-xs font-medium capitalize cursor-pointer transition-colors ${
                mode === m ? 'bg-[#4772FA] text-white' : 'text-[var(--tt-text-secondary)]'
              }`}
            >
              {m}
            </button>
          ))}
        </div>

        {/* Linked Task Picker */}
        <select
          value={selectedTaskId}
          onChange={(e) => setSelectedTaskId(e.target.value)}
          className="mb-6 max-w-xs w-full px-3 py-2 text-xs rounded-xl bg-[var(--tt-bg-card)] border border-[var(--tt-border)] focus:outline-none"
        >
          <option value="">No linked task (General Focus)</option>
          {activeTasks.map((t) => (
            <option key={t.id} value={t.id}>
              {t.title}
            </option>
          ))}
        </select>

        {/* Circular Timer Ring */}
        <div className="relative w-64 h-64 flex items-center justify-center mb-6">
          <svg className="w-full h-full -rotate-90" viewBox="0 0 220 220">
            <circle
              cx="110"
              cy="110"
              r="98"
              fill="none"
              stroke="var(--tt-border)"
              strokeWidth="8"
            />
            <circle
              cx="110"
              cy="110"
              r="98"
              fill="none"
              stroke="#4772FA"
              strokeWidth="8"
              strokeLinecap="round"
              strokeDasharray={2 * Math.PI * 98}
              strokeDashoffset={2 * Math.PI * 98 * (1 - progress)}
              className="transition-all duration-500"
            />
          </svg>
          <div className="absolute flex flex-col items-center">
            <span className="text-5xl font-bold tracking-tight tabular-nums">
              {mins}:{secs}
            </span>
            {mode === 'pomodoro' && !running && (
              <div className="flex items-center gap-1.5 mt-3">
                {[15, 25, 45].map((m) => (
                  <button
                    key={m}
                    onClick={() => {
                      setPomoMinutes(m);
                      setSecondsLeft(m * 60);
                    }}
                    className={`px-2 py-0.5 rounded text-[11px] cursor-pointer ${
                      pomoMinutes === m
                        ? 'bg-[#4772FA]/15 text-[#4772FA] font-semibold'
                        : 'text-[var(--tt-text-muted)]'
                    }`}
                  >
                    {m}m
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Controls */}
        <div className="flex items-center gap-3">
          <button
            onClick={() => {
              if (!running) startedAtRef.current = Date.now();
              setRunning((r) => !r);
            }}
            className="flex items-center gap-2 px-7 py-2.5 rounded-full bg-[#4772FA] hover:bg-[#365EE6] text-white font-medium text-sm shadow-sm cursor-pointer transition-colors"
          >
            {running ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
            {running ? 'Pause' : 'Start Focus'}
          </button>

          <button
            onClick={() => {
              if (mode === 'stopwatch' && elapsedSeconds > 0) {
                void handleStopAndSaveStopwatch();
              } else {
                setRunning(false);
                setSecondsLeft(pomoMinutes * 60);
                setElapsedSeconds(0);
              }
            }}
            title={mode === 'stopwatch' ? 'Finish & Save' : 'Reset'}
            className="p-2.5 rounded-full bg-[var(--tt-bg-card)] border border-[var(--tt-border)] hover:border-[#4772FA] cursor-pointer"
          >
            <RotateCcw className="w-4 h-4" />
          </button>

          <button
            onClick={toggleNoise}
            title="Ambient White Noise"
            className={`p-2.5 rounded-full border cursor-pointer ${
              noiseOn
                ? 'bg-[#4772FA]/15 border-[#4772FA] text-[#4772FA]'
                : 'bg-[var(--tt-bg-card)] border-[var(--tt-border)]'
            }`}
          >
            {noiseOn ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4" />}
          </button>
        </div>
      </div>

      {/* Focus Stats & History */}
      <div className="w-full md:w-80 border-t md:border-t-0 md:border-l border-[var(--tt-border)] p-4 bg-[var(--tt-bg-sidebar)] overflow-y-auto">
        <div className="p-3.5 rounded-2xl bg-[var(--tt-bg-main)] border border-[var(--tt-border)] mb-4">
          <p className="text-xs text-[var(--tt-text-muted)]">Today's Focus</p>
          <p className="text-2xl font-bold text-[#4772FA] mt-0.5">{totalTodayMinutes} mins</p>
        </div>

        <h3 className="text-xs font-semibold uppercase tracking-wider text-[var(--tt-text-muted)] mb-2">
          Recent Sessions
        </h3>
        <div className="space-y-2">
          {sessions.slice(0, 15).map((s) => (
            <div
              key={s.id}
              className="flex items-center justify-between p-2.5 rounded-xl bg-[var(--tt-bg-main)] border border-[var(--tt-border)] text-xs"
            >
              <div className="min-w-0">
                <p className="font-medium truncate">{s.taskTitle}</p>
                <p className="text-[11px] text-[var(--tt-text-muted)]">
                  {new Date(s.startedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })} · {s.mode}
                </p>
              </div>
              <span className="font-semibold text-[#4772FA] shrink-0">{s.durationMinutes}m</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
