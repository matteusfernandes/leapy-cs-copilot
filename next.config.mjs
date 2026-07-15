/** @type {import('next').NextConfig} */
const nextConfig = {
	experimental: {
		outputFileTracingIncludes: {
			'/api/chat': ['./content/docs/**/*'],
			'/api/docs/[id]': ['./content/docs/**/*'],
		},
	},
};
export default nextConfig;
