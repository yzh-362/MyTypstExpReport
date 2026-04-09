const API_BASE_URL = '';

class ApiClient {
  private baseUrl: string;
  private token: string | null = null;

  constructor(baseUrl: string) {
    this.baseUrl = baseUrl;
  }

  setToken(token: string | null) {
    this.token = token;
    if (token) {
      localStorage.setItem('access_token', token);
    } else {
      localStorage.removeItem('access_token');
    }
  }

  getToken(): string | null {
    if (!this.token) {
      this.token = localStorage.getItem('access_token');
    }
    return this.token;
  }

  private async request<T>(
    endpoint: string,
    options: RequestInit = {}
  ): Promise<T> {
    const url = `${this.baseUrl}${endpoint}`;

    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
      ...((options.headers as Record<string, string>) || {}),
    };

    const token = this.getToken();
    if (token) {
      headers['Authorization'] = `Bearer ${token}`;
    }

    let response: Response;
    try {
      response = await fetch(url, {
        ...options,
        headers,
      });
    } catch (networkError: any) {
      if (networkError.name === 'TypeError' && networkError.message?.includes('fetch')) {
        throw new Error('无法连接到后端服务，请确保后端已启动 (http://localhost:8000)');
      } else if (networkError.name === 'AbortError') {
        throw new Error('请求超时，请稍后重试');
      } else {
        throw new Error(`网络错误: ${networkError.message || '未知错误'}`);
      }
    }

    if (!response.ok) {
      let errorDetail: string;
      try {
        const errorData = await response.json();
        errorDetail = errorData.detail || `HTTP ${response.status}`;
      } catch {
        errorDetail = `HTTP ${response.status}: ${response.statusText}`;
      }
      throw new Error(errorDetail);
    }

    if (response.status === 204) {
      return {} as T;
    }

    const contentType = response.headers.get('content-type');
    if (contentType?.includes('application/pdf')) {
      return response.blob() as Promise<T>;
    }

    return response.json();
  }

  async login(name: string, studentId: string, college?: string, major?: string) {
    return this.request<{ access_token: string; token_type: string }>('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({ name, student_id: studentId, college, major }),
    });
  }

  async getMe() {
    return this.request<{ id: string; email: string; display_name: string; student_id: string; role: string; college: string | null; major: string | null; created_at: string }>('/api/auth/me');
  }

  async updateUserProfile(data: { college?: string; major?: string }) {
    return this.request<{ id: string; email: string; display_name: string; student_id: string; role: string; college: string | null; major: string | null; created_at: string }>('/api/auth/profile', {
      method: 'PUT',
      body: JSON.stringify(data),
    });
  }

  async logout() {
    return this.request('/api/auth/logout', { method: 'POST' });
  }

  async listReports() {
    return this.request<Array<{
      id: string;
      title: string;
      author_id: string;
      author_name: string | null;
      author_student_id: string | null;
      author_college: string | null;
      author_major: string | null;
      experiment_id: string | null;
      experiment_name: string | null;
      course_name: string | null;
      experiment_date: string | null;
      experiment_location: string | null;
      created_at: string;
      updated_at: string;
      score: number | null;
    }>>('/api/reports');
  }

  async getReport(id: string) {
    return this.request<{
      id: string;
      title: string;
      author_id: string;
      author_name: string | null;
      author_student_id: string | null;
      author_college: string | null;
      author_major: string | null;
      experiment_id: string | null;
      experiment_name: string | null;
      course_name: string | null;
      experiment_date: string | null;
      experiment_location: string | null;
      cells: any[];
      created_at: string;
      updated_at: string;
      score: number | null;
      feedback: string | null;
      graded_by: string | null;
      graded_at: string | null;
      grader_name: string | null;
      is_submitted: boolean;
      submitted_at: string | null;
    }>(`/api/reports/${id}`);
  }

  async createReport(title: string, cells?: any[], experimentId?: string, experimentDate?: string, experimentLocation?: string) {
    return this.request<{
      id: string;
      title: string;
      author_id: string;
      author_name: string | null;
      author_student_id: string | null;
      author_college: string | null;
      author_major: string | null;
      experiment_id: string | null;
      experiment_name: string | null;
      course_name: string | null;
      experiment_date: string | null;
      experiment_location: string | null;
      cells: any[];
      created_at: string;
      updated_at: string;
      score: number | null;
      feedback: string | null;
      graded_by: string | null;
      graded_at: string | null;
      grader_name: string | null;
      is_submitted: boolean;
      submitted_at: string | null;
    }>('/api/reports', {
      method: 'POST',
      body: JSON.stringify({ title, cells, experiment_id: experimentId, experiment_date: experimentDate, experiment_location: experimentLocation }),
    });
  }

  async updateReport(id: string, data: { title?: string; cells?: any[]; experiment_id?: string; experiment_date?: string; experiment_location?: string }, signal?: AbortSignal) {
    return this.request<{
      id: string;
      title: string;
      author_id: string;
      author_name: string | null;
      author_student_id: string | null;
      author_college: string | null;
      author_major: string | null;
      experiment_id: string | null;
      experiment_name: string | null;
      course_name: string | null;
      experiment_date: string | null;
      experiment_location: string | null;
      cells: any[];
      created_at: string;
      updated_at: string;
      score: number | null;
      feedback: string | null;
      graded_by: string | null;
      graded_at: string | null;
      grader_name: string | null;
      is_submitted: boolean;
      submitted_at: string | null;
    }>(`/api/reports/${id}`, {
      method: 'PUT',
      body: JSON.stringify(data),
      signal,
    });
  }

  async submitReport(id: string, bodyContent: string) {
    return this.request<{
      message: string;
      report_id: string;
      is_submitted: boolean;
      submitted_at: string;
      pdf_saved: boolean;
    }>(`/api/reports/${id}/submit`, {
      method: 'POST',
      body: JSON.stringify({ body_content: bodyContent }),
    });
  }

  async getReportPdf(id: string): Promise<Blob> {
    return this.request<Blob>(`/api/reports/${id}/pdf`, {
      method: 'GET',
    });
  }

  async deleteReport(id: string) {
    return this.request(`/api/reports/${id}`, { method: 'DELETE' });
  }

  async chat(messages: any[], currentCells: any[]) {
    return this.request<{ reply: string }>('/api/chat', {
      method: 'POST',
      body: JSON.stringify({ messages, current_cells: currentCells }),
    });
  }

  async generateCell(content: string, type: string) {
    return this.request<{ reply: string }>('/api/generate-cell', {
      method: 'POST',
      body: JSON.stringify({ content, type }),
    });
  }

  async compile(typstCode: string, configToml?: string): Promise<Blob> {
    return this.request<Blob>('/api/compile', {
      method: 'POST',
      body: JSON.stringify({ typst_code: typstCode, config_toml: configToml }),
    });
  }

  async compileWithMetadata(request: { body_content: string; metadata: any; config_toml?: string; report_id?: string }): Promise<Blob> {
    return this.request<Blob>('/api/compile', {
      method: 'POST',
      body: JSON.stringify({
        body_content: request.body_content,
        metadata: request.metadata,
        config_toml: request.config_toml,
        report_id: request.report_id
      }),
    });
  }

  async devCompile(typstCode: string, totpToken: string, configToml?: string): Promise<Blob> {
    return this.request<Blob>('/api/dev/compile', {
      method: 'POST',
      body: JSON.stringify({ typst_code: typstCode, config_toml: configToml }),
      headers: {
        'Authorization': `Dev ${totpToken}`
      }
    });
  }

  async devCompileWithMetadata(request: { body_content: string; metadata: any; config_toml?: string }, totpToken: string): Promise<Blob> {
    return this.request<Blob>('/api/dev/compile', {
      method: 'POST',
      body: JSON.stringify({
        body_content: request.body_content,
        metadata: request.metadata,
        config_toml: request.config_toml
      }),
      headers: {
        'Authorization': `Dev ${totpToken}`
      }
    });
  }

  async getDevTotpStatus(): Promise<{ enabled: boolean; configured?: boolean; current_token?: string; valid_for_seconds?: number; header_format?: string }> {
    return this.request('/api/dev/totp-status');
  }

  async submitTemplate(sourceCode: string) {
    return this.request<{ id: string; content_hash: string; similarity_score: number }>('/api/templates/submit', {
      method: 'POST',
      body: JSON.stringify({ source_code: sourceCode }),
    });
  }

  async listTemplates() {
    return this.request<Array<{
      id: string;
      content_hash: string;
      source_code: string;
      similarity_score: number;
      author_id: string;
      created_at: string;
    }>>('/api/templates');
  }

  async healthCheck() {
    return this.request<{ status: string }>('/api/health');
  }

  // Courses and Experiments
  async listCourses() {
    return this.request<Array<{
      id: string;
      name: string;
      code: string | null;
      description: string | null;
      created_at: string;
    }>>('/api/courses');
  }

  async listCourseExperiments(courseId: string) {
    return this.request<Array<{
      id: string;
      name: string;
      description: string | null;
      location: string | null;
      course_id: string;
      course_name: string | null;
      created_at: string;
    }>>(`/api/courses/${courseId}/experiments`);
  }

  async listAllExperiments() {
    return this.request<Array<{
      id: string;
      name: string;
      description: string | null;
      location: string | null;
      course_id: string;
      course_name: string | null;
      created_at: string;
    }>>('/api/courses/experiments/all');
  }
}

export const apiClient = new ApiClient(API_BASE_URL);
