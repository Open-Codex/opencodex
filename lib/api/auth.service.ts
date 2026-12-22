import { fetchApi, getApiBaseUrl } from "./client";
import {
	seniorityToApi,
	type ApiGithubAuthorizeUrl,
	type ApiMessageResponse,
} from "./types";

export interface LoginResponse {
	access_token: string;
}

export interface RegisterPayload {
	email: string;
	password: string;
	name: string;
	username: string;
	seniority: string;
	role: string;
}

export function getGithubLoginUrl(): string {
	return `${getApiBaseUrl()}/auth/github/login`;
}

export const AuthService = {
	async login(email: string, password: string): Promise<LoginResponse> {
		return fetchApi("/auth/login", {
			method: "POST",
			body: JSON.stringify({ email, password }),
		});
	},

	async register(data: RegisterPayload): Promise<LoginResponse> {
		return fetchApi("/auth/register", {
			method: "POST",
			body: JSON.stringify({
				...data,
				seniority: seniorityToApi(data.seniority),
			}),
		});
	},

	async exchangeGithubCode(code: string): Promise<LoginResponse> {
		return fetchApi<LoginResponse>("/auth/github/exchange", {
			method: "POST",
			body: JSON.stringify({ code }),
		});
	},

	async startGithubLink(): Promise<ApiGithubAuthorizeUrl> {
		return fetchApi<ApiGithubAuthorizeUrl>("/auth/github/link", {
			method: "POST",
			credentials: "include",
		});
	},

	async unlinkGithub(): Promise<ApiMessageResponse> {
		return fetchApi<ApiMessageResponse>("/auth/github/link", {
			method: "DELETE",
		});
	},
};
