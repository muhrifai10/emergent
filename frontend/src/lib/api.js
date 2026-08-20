import axios from "axios";

export const BACKEND_URL = process.env.REACT_APP_BACKEND_URL;
export const API = `${BACKEND_URL}/api`;

export const api = axios.create({ baseURL: API, withCredentials: true });

export async function streamGeneration(path, language, onChunk) {
  const start = await api.post(path, { language });
  const jobId = start.data.job_id;
  while (true) {
    await new Promise((r) => setTimeout(r, 2500));
    const res = await api.get(`/generations/${jobId}`);
    const { status, content, error } = res.data;
    if (content) onChunk(content);
    if (status === "completed") return content;
    if (status === "failed") throw new Error(error || "Generation failed");
  }
}
