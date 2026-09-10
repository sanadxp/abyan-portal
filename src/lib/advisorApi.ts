import { csrfHeaders } from './csrf';

const API_BASE = (import.meta as unknown as { env: Record<string, string> }).env?.VITE_API_URL ?? '';

export interface AdvisorMessage {
  role: 'user' | 'assistant';
  content: string;
  timestamp: number;
}

export async function sendAdvisorMessage(
  message: string,
  history: AdvisorMessage[],
): Promise<string> {
  const res = await fetch(`${API_BASE}/api/advisor`, {
    method: 'POST',
    credentials: 'include',
    headers: { 'Content-Type': 'application/json', ...csrfHeaders() },
    body: JSON.stringify({
      message,
      history: history.map((m) => ({ role: m.role === 'assistant' ? 'model' : 'user', content: m.content })),
    }),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || 'حدث خطأ غير متوقع');
  return data.reply;
}
