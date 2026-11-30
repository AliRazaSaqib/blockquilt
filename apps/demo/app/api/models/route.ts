import { listModels } from "@/lib/models";

/** Lists the models the demo can use. Never includes API keys. */
export function GET(): Response {
  const { models, defaultId } = listModels();
  return Response.json(
    {
      defaultId,
      models: models.map(({ id, provider, label, available, hint }) => ({
        id,
        provider,
        label,
        available,
        hint,
      })),
    },
    { headers: { "cache-control": "no-store" } },
  );
}
