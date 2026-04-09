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
      localStorage.setItem('teacher_access_token', token);
    } else {
      localStorage.removeItem('teacher_access_token');
    }
  }

  getToken(): string | null {
    if (!this.token) {
      this.token = localStorage.getItem('teacher_access_token');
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

  async loginWithCredentials(email: string, password: string) {
    return this.request<{ access_token: string; token_type: string }>('/api/auth/login/credentials', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    });
  }

  async getMe() {
    return this.request<{ id: string; email: string; display_name: string; student_id: string; role: string; college: string | null; major: string | null; created_at: string }>('/api/auth/me');
  }

  async logout() {
    return this.request('/api/auth/logout', { method: 'POST' });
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
    }>(`/api/admin/reports/${id}`);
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

  async getAllReports(params?: {
    skip?: number;
    limit?: number;
    search?: string;
    graded?: boolean;
    experiment_id?: string;
    course_id?: string;
    college?: string;
    major?: string;
    experiment_date_from?: string;
    experiment_date_to?: string;
    is_submitted?: boolean;
  }) {
    const queryParams = new URLSearchParams();
    if (params?.skip !== undefined) queryParams.append('skip', params.skip.toString());
    if (params?.limit !== undefined) queryParams.append('limit', params.limit.toString());
    if (params?.search) queryParams.append('search', params.search);
    if (params?.graded !== undefined) queryParams.append('graded', params.graded.toString());
    if (params?.experiment_id) queryParams.append('experiment_id', params.experiment_id);
    if (params?.course_id) queryParams.append('course_id', params.course_id);
    if (params?.college) queryParams.append('college', params.college);
    if (params?.major) queryParams.append('major', params.major);
    if (params?.experiment_date_from) queryParams.append('experiment_date_from', params.experiment_date_from);
    if (params?.experiment_date_to) queryParams.append('experiment_date_to', params.experiment_date_to);
    if (params?.is_submitted !== undefined) queryParams.append('is_submitted', params.is_submitted.toString());

    return this.request<{
      total: number;
      reports: Array<{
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
        cells: string;
        created_at: string;
        updated_at: string;
        score: number | null;
        feedback: string | null;
        graded_by: string | null;
        graded_at: string | null;
        grader_name: string | null;
        is_submitted: boolean;
        submitted_at: string | null;
      }>;
    }>(`/api/admin/reports?${queryParams.toString()}`);
  }

  async gradeReport(reportId: string, score: number, feedback?: string) {
    return this.request<{
      message: string;
      report_id: string;
      score: number;
      feedback?: string;
      graded_by: string;
      graded_at: string;
    }>(`/api/admin/reports/${reportId}/grade`, {
      method: 'POST',
      body: JSON.stringify({ score, feedback }),
    });
  }

  async deleteReport(reportId: string) {
    return this.request<{ message: string }>(`/api/admin/reports/${reportId}`, {
      method: 'DELETE',
    });
  }

  async getReportPdf(reportId: string): Promise<Blob> {
    return this.request<Blob>(`/api/reports/${reportId}/pdf`, {
      method: 'GET',
    });
  }

  async getAdminStats() {
    return this.request<{
      total_reports: number;
      graded_reports: number;
      ungraded_reports: number;
      average_score: number;
    }>('/api/admin/stats');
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

  // Admin: Student Password Management
  async listStudents(params?: {
    skip?: number;
    limit?: number;
    search?: string;
    college?: string;
    major?: string;
  }) {
    const queryParams = new URLSearchParams();
    if (params?.skip !== undefined) queryParams.append('skip', params.skip.toString());
    if (params?.limit !== undefined) queryParams.append('limit', params.limit.toString());
    if (params?.search) queryParams.append('search', params.search);
    if (params?.college) queryParams.append('college', params.college);
    if (params?.major) queryParams.append('major', params.major);

    return this.request<{
      total: number;
      students: Array<{
        id: string;
        display_name: string;
        student_id: string;
        email: string;
        college: string | null;
        major: string | null;
        has_password: boolean;
        created_at: string;
      }>;
    }>(`/api/admin/students?${queryParams.toString()}`);
  }

  async updateStudentPassword(studentId: string, studentPassword: string) {
    return this.request<{
      message: string;
      student_id: string;
      student_name: string;
      has_password: boolean;
    }>(`/api/admin/students/${studentId}/password`, {
      method: 'PUT',
      body: JSON.stringify({ student_password: studentPassword }),
    });
  }

  async getStudentDetail(studentId: string) {
    return this.request<{
      id: string;
      display_name: string;
      student_id: string;
      email: string;
      college: string | null;
      major: string | null;
      has_password: boolean;
      created_at: string;
    }>(`/api/admin/students/${studentId}`);
  }

  // Admin: Course Management
  async adminListCourses() {
    return this.request<Array<{
      id: string;
      name: string;
      code: string | null;
      description: string | null;
      created_at: string;
    }>>('/api/admin/courses');
  }

  async createCourse(courseData: { code: string; name: string; description?: string }) {
    return this.request<{
      id: string;
      name: string;
      code: string | null;
      description: string | null;
      created_at: string;
    }>('/api/admin/courses', {
      method: 'POST',
      body: JSON.stringify(courseData),
    });
  }

  async updateCourse(courseId: string, courseData: { code: string; name: string; description?: string }) {
    return this.request<{
      id: string;
      name: string;
      code: string | null;
      description: string | null;
      created_at: string;
    }>(`/api/admin/courses/${courseId}`, {
      method: 'PUT',
      body: JSON.stringify(courseData),
    });
  }

  async deleteCourse(courseId: string) {
    return this.request<{ message: string }>(`/api/admin/courses/${courseId}`, {
      method: 'DELETE',
    });
  }

  // Admin: Experiment Management
  async adminListExperiments(courseId?: string) {
    const queryParams = new URLSearchParams();
    if (courseId) queryParams.append('course_id', courseId);

    return this.request<Array<{
      id: string;
      name: string;
      description: string | null;
      location: string | null;
      course_id: string;
      course_name: string | null;
      created_at: string;
    }>>(`/api/admin/experiments?${queryParams.toString()}`);
  }

  async createExperiment(expData: { course_id: string; name: string; description?: string; location?: string }) {
    return this.request<{
      id: string;
      name: string;
      description: string | null;
      location: string | null;
      course_id: string;
      course_name: string | null;
      created_at: string;
    }>('/api/admin/experiments', {
      method: 'POST',
      body: JSON.stringify(expData),
    });
  }

  async updateExperiment(experimentId: string, expData: { course_id: string; name: string; description?: string; location?: string }) {
    return this.request<{
      id: string;
      name: string;
      description: string | null;
      location: string | null;
      course_id: string;
      course_name: string | null;
      created_at: string;
    }>(`/api/admin/experiments/${experimentId}`, {
      method: 'PUT',
      body: JSON.stringify(expData),
    });
  }

  async deleteExperiment(experimentId: string) {
    return this.request<{ message: string }>(`/api/admin/experiments/${experimentId}`, {
      method: 'DELETE',
    });
  }
}

export const apiClient = new ApiClient(API_BASE_URL);
