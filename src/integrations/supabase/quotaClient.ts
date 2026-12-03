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

const QUOTA_URL = import.meta.env.NEXT_PUBLIC_SUPABASE_URL || import.meta.env.VITE_SUPABASE_URL;
const QUOTA_KEY = import.meta.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY || import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY;

export const quotaSupabase = createClient<QuotaDatabase>(
  QUOTA_URL,
  QUOTA_KEY,
  {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
    },
  },
);
