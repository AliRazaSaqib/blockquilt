/**
 * Image hosts the demo lets `image` blocks load from. Everything else shows
 * the alt text instead, so a prompt-injected model can't leak data through an
 * image URL to a server it controls.
 */
export const DEMO_IMAGE_HOSTS = ["images.unsplash.com"] as const;
