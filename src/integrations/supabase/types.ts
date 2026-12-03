export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: "13.0.5"
  }
  public: {
    Tables: {
      app_settings: {
        Row: {
          key: string
          updated_at: string
          updated_by: string | null
          value: NonNullable<Json>
        }
        ComputedFields: never
        Insert: {
          key: string
          updated_at?: string
          updated_by?: string | null
          value?: NonNullable<Json>
        }
        Update: {
          key?: string
          updated_at?: string
          updated_by?: string | null
          value?: NonNullable<Json>
        }
        Relationships: []
      }
      authorized_receivers: {
        Row: {
          added_by: string | null
          created_at: string | null
          id: string
          is_primary: boolean | null
          password_hash: string | null
          phone_number: string | null
          username: string | null
        }
        ComputedFields: never
        Insert: {
          added_by?: string | null
          created_at?: string | null
          id?: string
          is_primary?: boolean | null
          password_hash?: string | null
          phone_number?: string | null
          username?: string | null
        }
        Update: {
          added_by?: string | null
          created_at?: string | null
          id?: string
          is_primary?: boolean | null
          password_hash?: string | null
          phone_number?: string | null
          username?: string | null
        }
        Relationships: []
      }
      device_presence: {
        Row: {
          device_label: string
          id: string
          last_seen: string
          owner_id: string
          peer_code: string
        }
        ComputedFields: never
        Insert: {
          device_label: string
          id?: string
          last_seen?: string
          owner_id: string
          peer_code: string
        }
        Update: {
          device_label?: string
          id?: string
          last_seen?: string
          owner_id?: string
          peer_code?: string
        }
        Relationships: []
      }
      pending_transfers: {
        Row: {
          created_at: string
          downloaded: boolean | null
          file_name: string
          file_size: number
          file_type: string | null
          id: string
          owner_id: string | null
          sender_name: string
          source_file_id: string | null
          storage_path: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          downloaded?: boolean | null
          file_name: string
          file_size: number
          file_type?: string | null
          id?: string
          owner_id?: string | null
          sender_name: string
          source_file_id?: string | null
          storage_path: string
        }
        Update: {
          created_at?: string
          downloaded?: boolean | null
          file_name?: string
          file_size?: number
          file_type?: string | null
          id?: string
          owner_id?: string | null
          sender_name?: string
          source_file_id?: string | null
          storage_path?: string
        }
        Relationships: []
      }
      platform_feedback: {
        Row: {
          animation_feedback: string
          created_at: string
          device_context: string
          device_id: string | null
          extra: NonNullable<Json>
          favorite_feature: string
          id: string
          is_read: boolean
          overall_rating: number
          sender_username: string
          speed_reliability: string
          suggestions: string | null
          ui_feedback: string
        }
        ComputedFields: never
        Insert: {
          animation_feedback: string
          created_at?: string
          device_context?: string
          device_id?: string | null
          extra?: NonNullable<Json>
          favorite_feature: string
          id?: string
          is_read?: boolean
          overall_rating: number
          sender_username?: string
          speed_reliability: string
          suggestions?: string | null
          ui_feedback: string
        }
        Update: {
          animation_feedback?: string
          created_at?: string
          device_context?: string
          device_id?: string | null
          extra?: NonNullable<Json>
          favorite_feature?: string
          id?: string
          is_read?: boolean
          overall_rating?: number
          sender_username?: string
          speed_reliability?: string
          suggestions?: string | null
          ui_feedback?: string
        }
        Relationships: []
      }
      profiles: {
        Row: {
          created_at: string
          display_name: string | null
          id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          display_name?: string | null
          id: string
        }
        Update: {
          created_at?: string
          display_name?: string | null
          id?: string
        }
        Relationships: []
      }
      registered_devices: {
        Row: {
          avatar_id: string
          created_at: string
          device_id: string
          device_label: string | null
          id: string
          ip_address: string | null
          last_seen_at: string
          updated_at: string
          user_agent: string | null
          username: string
          username_lower: string
        }
        ComputedFields: never
        Insert: {
          avatar_id?: string
          created_at?: string
          device_id: string
          device_label?: string | null
          id?: string
          ip_address?: string | null
          last_seen_at?: string
          updated_at?: string
          user_agent?: string | null
          username: string
        }
        Update: {
          avatar_id?: string
          created_at?: string
          device_id?: string
          device_label?: string | null
          id?: string
          ip_address?: string | null
          last_seen_at?: string
          updated_at?: string
          user_agent?: string | null
          username?: string
        }
        Relationships: []
      }
      room_files: {
        Row: {
          file_name: string
          file_order: number
          file_size: number
          file_type: string | null
          id: string
          room_id: string
        }
        ComputedFields: never
        Insert: {
          file_name: string
          file_order: number
          file_size: number
          file_type?: string | null
          id?: string
          room_id: string
        }
        Update: {
          file_name?: string
          file_order?: number
          file_size?: number
          file_type?: string | null
          id?: string
          room_id?: string
        }
        Relationships: []
      }
      rooms: {
        Row: {
          created_at: string
          creator_device_id: string | null
          expires_at: string
          id: string
          password_hash: string | null
          room_code: string
          sender_name: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          creator_device_id?: string | null
          expires_at?: string
          id?: string
          password_hash?: string | null
          room_code: string
          sender_name?: string | null
        }
        Update: {
          created_at?: string
          creator_device_id?: string | null
          expires_at?: string
          id?: string
          password_hash?: string | null
          room_code?: string
          sender_name?: string | null
        }
        Relationships: []
      }
      sender_feedback_responses: {
        Row: {
          accounts_opinion: string
          additional_comments: string | null
          age: number
          campaign_key: string
          created_at: string
          daily_helpfulness: string
          daily_helpfulness_detail: string | null
          favorite_feature: string
          favorite_feature_detail: string | null
          gender: string
          gender_detail: string | null
          id: string
          most_wanted_improvement: string
          pricing_preference: string
          respondent_name: string
          usage_frequency: string
          wants_upgrade: string
          wants_upgrade_detail: string | null
        }
        ComputedFields: never
        Insert: {
          accounts_opinion: string
          additional_comments?: string | null
          age: number
          campaign_key?: string
          created_at?: string
          daily_helpfulness: string
          daily_helpfulness_detail?: string | null
          favorite_feature: string
          favorite_feature_detail?: string | null
          gender: string
          gender_detail?: string | null
          id?: string
          most_wanted_improvement: string
          pricing_preference: string
          respondent_name: string
          usage_frequency: string
          wants_upgrade: string
          wants_upgrade_detail?: string | null
        }
        Update: {
          accounts_opinion?: string
          additional_comments?: string | null
          age?: number
          campaign_key?: string
          created_at?: string
          daily_helpfulness?: string
          daily_helpfulness_detail?: string | null
          favorite_feature?: string
          favorite_feature_detail?: string | null
          gender?: string
          gender_detail?: string | null
          id?: string
          most_wanted_improvement?: string
          pricing_preference?: string
          respondent_name?: string
          usage_frequency?: string
          wants_upgrade?: string
          wants_upgrade_detail?: string | null
        }
        Relationships: []
      }
      site_visits: {
        Row: {
          created_at: string
          id: string
          user_agent: string | null
          visitor_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          user_agent?: string | null
          visitor_id: string
        }
        Update: {
          created_at?: string
          id?: string
          user_agent?: string | null
          visitor_id?: string
        }
        Relationships: []
      }
      system_heartbeat: {
        Row: {
          created_at: string
          id: string
          note: string | null
          source: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          note?: string | null
          source?: string
        }
        Update: {
          created_at?: string
          id?: string
          note?: string | null
          source?: string
        }
        Relationships: []
      }
      transfer_events: {
        Row: {
          created_at: string
          file_name: string
          file_size: number
          file_type: string | null
          id: string
          sender_name: string
          status: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          file_name: string
          file_size: number
          file_type?: string | null
          id?: string
          sender_name: string
          status?: string
        }
        Update: {
          created_at?: string
          file_name?: string
          file_size?: number
          file_type?: string | null
          id?: string
          sender_name?: string
          status?: string
        }
        Relationships: []
      }
      user_files: {
        Row: {
          created_at: string
          file_name: string
          file_size: number
          file_type: string | null
          id: string
          owner_id: string
          storage_path: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          file_name: string
          file_size: number
          file_type?: string | null
          id?: string
          owner_id: string
          storage_path: string
        }
        Update: {
          created_at?: string
          file_name?: string
          file_size?: number
          file_type?: string | null
          id?: string
          owner_id?: string
          storage_path?: string
        }
        Relationships: []
      }
      user_roles: {
        Row: {
          id: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        ComputedFields: never
        Insert: {
          id?: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Update: {
          id?: string
          role?: Database["public"]["Enums"]["app_role"]
          user_id?: string
        }
        Relationships: []
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      check_username_availability: {
        Args: {
          p_device_id?: string
          p_username: string
        }
        Returns: Json
      }
      cleanup_expired_rooms: {
        Args: Record<PropertyKey, never>
        Returns: number
      }
      expire_stale_transfers: {
        Args: Record<PropertyKey, never>
        Returns: number
      }
      get_site_analytics: { Args: Record<PropertyKey, never>; Returns: Json }
      has_role: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"]
          _user_id: string
        }
        Returns: boolean
      }
      keep_backend_awake: {
        Args: Record<PropertyKey, never>
        Returns: undefined
      }
      register_device_identity: {
        Args: {
          p_avatar_id?: string
          p_device_id: string
          p_device_label?: string
          p_ip_address?: string
          p_user_agent?: string
          p_username: string
        }
        Returns: Json
      }
    }
    Enums: {
      app_role: "admin" | "editor"
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
}

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] &
        DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] &
        DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R
      }
      ? R
      : never
    : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I
      }
      ? I
      : never
    : never

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U
      }
      ? U
      : never
    : never

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema["Enums"]
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never) = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never) = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never

export const Constants = {
  public: {
    Enums: {
      app_role: ["admin", "editor"],
    },
  },
} as const
