import api from "../lib/axios";

interface LoginResponseData {
  token: string;
  user: {
    id: string;
    email: string;
    username: string;
    role: string;
  };
}

export async function registerUser(data: {
  name: string;
  email: string;
  password: string;
  role: string;
}) {
  const res = await api.post("/auth/register", data);
  return res.data.data; // unwrap envelope -> the actual user object
}

export async function loginUser(data: { email: string; password: string }) {
  const res = await api.post<{
    data: LoginResponseData;
    message: string;
    meta: unknown;
  }>("/auth/login", data);

  return res.data.data; // unwrap envelope -> { token, user }
}