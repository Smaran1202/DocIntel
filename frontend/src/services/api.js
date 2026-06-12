import axios from "axios";

export const API_BASE_URL =
  import.meta.env.VITE_API_BASE_URL || "http://127.0.0.1:8000";

const TOKEN_KEY = "token";
const OLD_TOKEN_KEY = "docintel_token";
const USER_KEY = "docintel_user";

export const apiClient = axios.create({
  baseURL: API_BASE_URL,
});

apiClient.interceptors.request.use((config) => {
  const token = localStorage.getItem(TOKEN_KEY);
  console.log("JWT Token:", token);

  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }

  return config;
});

apiClient.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401) {
      clearSession();
      window.dispatchEvent(new Event("auth:logout"));
    }

    return Promise.reject(error);
  }
);

export function getToken() {
  return localStorage.getItem(TOKEN_KEY);
}

export function saveSession(token, user) {
  localStorage.setItem(TOKEN_KEY, token);
  localStorage.removeItem(OLD_TOKEN_KEY);
  localStorage.setItem(USER_KEY, JSON.stringify(user));
}

export function clearSession() {
  localStorage.removeItem(TOKEN_KEY);
  localStorage.removeItem(OLD_TOKEN_KEY);
  localStorage.removeItem(USER_KEY);
}

export function getStoredUser() {
  const user = localStorage.getItem(USER_KEY);

  if (!user) {
    return null;
  }

  try {
    return JSON.parse(user);
  } catch {
    return null;
  }
}

function getErrorMessage(error, fallbackMessage) {
  return error.response?.data?.detail || error.message || fallbackMessage;
}

export async function getDocuments() {
  try {
    const response = await apiClient.get("/documents");
    return response.data;
  } catch (error) {
    throw new Error(getErrorMessage(error, "Could not load documents"));
  }
}

export async function getDocumentById(id) {
  try {
    const response = await apiClient.get(`/documents/${id}`);
    return response.data;
  } catch (error) {
    throw new Error(getErrorMessage(error, "Could not load document"));
  }
}

export async function uploadAndSummarize(file) {
  const formData = new FormData();
  formData.append("file", file);

  try {
    const response = await apiClient.post("/documents/summarize", formData);
    return response.data;
  } catch (error) {
    throw new Error(getErrorMessage(error, "Upload failed"));
  }
}

export async function askDocumentQuestion(id, question) {
  try {
    const response = await apiClient.post(`/documents/${id}/query`, { question });
    return response.data;
  } catch (error) {
    throw new Error(getErrorMessage(error, "Could not answer question"));
  }
}

export async function deleteDocument(id) {
  try {
    const response = await apiClient.delete(`/documents/${id}`);
    return response.data;
  } catch (error) {
    throw new Error(getErrorMessage(error, "Could not delete document"));
  }
}

export async function runDocumentAnalysis(id) {
  try {
    const response = await apiClient.post(`/documents/${id}/analysis`);
    return response.data;
  } catch (error) {
    throw new Error(getErrorMessage(error, "Could not analyze document"));
  }
}

export async function getDocumentAnalysis(id) {
  try {
    const response = await apiClient.get(`/documents/${id}/analysis`);
    return response.data;
  } catch (error) {
    throw new Error(getErrorMessage(error, "Could not load document analysis"));
  }
}

export async function searchDocuments(query) {
  try {
    const response = await apiClient.post("/documents/search", { query });
    return response.data;
  } catch (error) {
    throw new Error(getErrorMessage(error, "Could not search documents"));
  }
}

export async function registerUser(data) {
  try {
    const response = await apiClient.post("/auth/register", data);
    return response.data;
  } catch (error) {
    throw new Error(getErrorMessage(error, "Could not register"));
  }
}

export async function loginUser(data) {
  try {
    const response = await apiClient.post("/auth/login", data);
    return response.data;
  } catch (error) {
    throw new Error(getErrorMessage(error, "Could not login"));
  }
}

export async function getCurrentUser() {
  try {
    const response = await apiClient.get("/auth/me");
    return response.data;
  } catch (error) {
    throw new Error(getErrorMessage(error, "Could not load user"));
  }
}

export async function updateProfile(data) {
  try {
    const response = await apiClient.put("/auth/profile", data);
    return response.data;
  } catch (error) {
    throw new Error(getErrorMessage(error, "Could not update profile"));
  }
}
