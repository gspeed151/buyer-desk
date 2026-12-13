import { getSettings } from "@/lib/db";
export const dynamic = "force-dynamic";
export function GET() {
  return new Response(JSON.stringify(getSettings().value, null, 2), {
    headers: { "content-type": "application/json", "content-disposition": 'attachment; filename="buyer-desk-settings.json"' },
  });
}
