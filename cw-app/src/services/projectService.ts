import api from "../lib/axios";
 
export interface ProjectFormData {
  title: string;
  projectType: string;
  constructionType?: string;
  shortDescription: string;
  address: string;
  city?: string;
  province?: string;
  landArea?: string;
  builtUpArea?: string;
  floors?: string;
  requirements?: string[];
  details?: Record<string, Record<string, unknown>>;
  budgetMin?: string | number;
  budgetMax?: string | number;
  startDate?: string;
  duration?: string;
  urgency?: string;
  photos?: { originalName?: string; fileName?: string; size?: number; destination?: string }[];
}
 
interface Project extends ProjectFormData {
  _id: string;
  owner: string;
  status: string;
  createdAt: string;
  updatedAt: string;
}
interface ApiEnvelope<T> {
    data: T;
    message: string;
    meta: unknown;
  }

  // CHANGED: sends multipart/form-data (the painting form's text as JSON in a "data"
  // field, photos in "photos"). Don't set a Content-Type header by hand: the browser
  // adds it together with the multipart boundary.
  export async function createProject(form: FormData) {
    const res = await api.post<ApiEnvelope<Project>>("/projects/post-project", form);
    return res.data.data ?? (res.data as unknown as Project); // envelope if present, else the project itself
  }

  export async function getMyProjects() {
    const res = await api.get<ApiEnvelope<Project[]>>("/projects/my-projects");
    return res.data.data;
  }
   
  export async function getProjectById(id: string) {
    const res = await api.get<ApiEnvelope<Project>>(`/projects/${id}`);
    return res.data.data;
  }