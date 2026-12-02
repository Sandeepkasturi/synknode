import { createClient } from "@supabase/supabase-js";
import type { Database, Json } from "./types";

type QuotaDatabase = Omit<Database, "public"> & {
  public: Omit<Database["public"], "Functions"> & {
    Functions: Database["public"]["Functions"] & {
      check_sender_daily_quota: {
        Args: {
          p_sender_name: string;
          p_new_bytes: number;
          p_daily_limit_gb?: number;
        };
        Returns: Json;
      };
    };
  };
};

export const quotaSupabase = createClient<QuotaDatabase>(
  import.meta.env.NEXT_PUBLIC_SUPABASE_URL,
  import.meta.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
  {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
    },
  },
);
