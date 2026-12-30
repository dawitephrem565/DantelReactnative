// supabase/functions/generate-upload-urls/index.ts
// Generates pre-signed S3 upload URLs for bulk image uploads.
// Deploy with: supabase functions deploy generate-upload-urls

import { serve } from "https://deno.land/std@0.177.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const CORS_HEADERS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type",
};

serve(async (req: Request) => {
  // Handle CORS preflight
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: CORS_HEADERS });
  }

  try {
    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const supabaseServiceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const supabase = createClient(supabaseUrl, supabaseServiceKey);

    const { fileNames, bucket = "product-images" } = await req.json();

    if (!Array.isArray(fileNames) || fileNames.length === 0) {
      return new Response(
        JSON.stringify({ error: "fileNames must be a non-empty array" }),
        { status: 400, headers: { ...CORS_HEADERS, "Content-Type": "application/json" } }
      );
    }

    if (fileNames.length > 10) {
      return new Response(
        JSON.stringify({ error: "Maximum 10 files per request" }),
        { status: 400, headers: { ...CORS_HEADERS, "Content-Type": "application/json" } }
      );
    }

    // Create signed upload URLs (valid for 1 hour)
    const expiresIn = 3600;

    const signedUrls = await Promise.all(
      fileNames.map(async (fileName: string) => {
        const { data, error } = await supabase.storage
          .from(bucket)
          .createSignedUploadUrl(fileName, expiresIn);

        if (error) throw error;
        return { fileName, signedUrl: data.signedUrl };
      })
    );

    return new Response(
      JSON.stringify({ urls: signedUrls }),
      {
        status: 200,
        headers: { ...CORS_HEADERS, "Content-Type": "application/json" },
      }
    );
  } catch (err: any) {
    return new Response(
      JSON.stringify({ error: err?.message || "Failed to generate upload URLs" }),
      {
        status: 500,
        headers: { ...CORS_HEADERS, "Content-Type": "application/json" },
      }
    );
  }
});
