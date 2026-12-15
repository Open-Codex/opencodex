import { Developer } from "./types";
import { DeveloperService } from "./api/developer.service";

export async function getDeveloperByUsername(
	username: string,
): Promise<Developer | null> {
	return DeveloperService.getByUsername(username, {
		next: { revalidate: 60 },
	});
}

export async function getFeaturedDevelopers(): Promise<Developer[]> {
	return DeveloperService.getFeatured({ next: { revalidate: 300 } });
}

export const ALL_ROLES = [
	"Backend Engineer",
	"Data Engineer",
	"DevOps Engineer",
	"Frontend Engineer",
	"Full Stack Engineer",
	"Machine Learning Engineer",
	"Mobile Engineer",
	"Platform Engineer",
	"Security Engineer",
];
export const ALL_SENIORITIES = [
	"Junior",
	"Mid",
	"Senior",
	"Staff",
	"Lead",
	"Principal",
];
export const ALL_AVAILABILITIES = ["available", "busy", "unavailable"];
export const ALL_LANGUAGES: string[] = [];
export const ALL_STACKS = [
	"C++",
	"CSS",
	"Cloudflare Workers",
	"Docker",
	"Expo",
	"Express",
	"FastAPI",
	"Flutter",
	"GSAP",
	"Go",
	"GraphQL",
	"Java",
	"JavaScript",
	"Kafka",
	"Kotlin",
	"Kubernetes",
	"MongoDB",
	"NestJS",
	"Next.js",
	"Node.js",
	"PostgreSQL",
	"Prisma",
	"Python",
	"PyTorch",
	"React",
	"React Native",
	"Redis",
	"Rust",
	"Spring Boot",
	"Swift",
	"Tailwind CSS",
	"TensorFlow",
	"Three.js",
	"TypeScript",
	"Vue.js",
];
