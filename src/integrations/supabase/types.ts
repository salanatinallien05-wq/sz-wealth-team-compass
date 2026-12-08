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
    PostgrestVersion: "17.1"
  }
  public: {
    Tables: {
      message_receipts: {
        Row: {
          message_id: string
          read_at: string
          user_id: string
          user_name: string
        }
        ComputedFields: never
        Insert: {
          message_id: string
          read_at?: string
          user_id: string
          user_name: string
        }
        Update: {
          message_id?: string
          read_at?: string
          user_id?: string
          user_name?: string
        }
        Relationships: [
          {
            foreignKeyName: "message_receipts_message_id_fkey"
            columns: ["message_id"]
            isOneToOne: false
            referencedRelation: "messages"
            referencedColumns: ["id"]
          },
        ]
      }
      messages: {
        Row: {
          author_id: string
          author_name: string
          body: string
          channel: string
          id: string
          recipient_id: string | null
          sent_at: string
        }
        ComputedFields: never
        Insert: {
          author_id: string
          author_name: string
          body: string
          channel: string
          id?: string
          recipient_id?: string | null
          sent_at?: string
        }
        Update: {
          author_id?: string
          author_name?: string
          body?: string
          channel?: string
          id?: string
          recipient_id?: string | null
          sent_at?: string
        }
        Relationships: []
      }
      operations_access: {
        Row: {
          departments: string[]
          email: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          departments?: string[]
          email: string
          updated_at?: string
        }
        Update: {
          departments?: string[]
          email?: string
          updated_at?: string
        }
        Relationships: []
      }
      operations_items: {
        Row: {
          data: NonNullable<Json>
          id: string
          private: boolean
          updated_at: string
          version: number
        }
        ComputedFields: never
        Insert: {
          data: NonNullable<Json>
          id?: string
          private?: boolean
          updated_at?: string
          version?: number
        }
        Update: {
          data?: NonNullable<Json>
          id?: string
          private?: boolean
          updated_at?: string
          version?: number
        }
        Relationships: []
      }
      pay_rates: {
        Row: {
          amount: number
          profile_id: string
          rate_type: string
          updated_at: string
          updated_by: string | null
        }
        ComputedFields: never
        Insert: {
          amount: number
          profile_id: string
          rate_type: string
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          amount?: number
          profile_id?: string
          rate_type?: string
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "pay_rates_profile_id_fkey"
            columns: ["profile_id"]
            isOneToOne: true
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      presence: {
        Row: {
          active_at: string
          user_id: string
          user_name: string
        }
        ComputedFields: never
        Insert: {
          active_at?: string
          user_id: string
          user_name: string
        }
        Update: {
          active_at?: string
          user_id?: string
          user_name?: string
        }
        Relationships: []
      }
      profiles: {
        Row: {
          active: boolean
          break_minutes: number
          created_at: string
          department: string
          email: string | null
          expected_weekly_hours: number
          full_name: string
          id: string
          kpi_role: string
          schedule_days: string[]
          shift_end: string
          shift_start: string
          start_date: string | null
          title: string
          updated_at: string
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          break_minutes?: number
          created_at?: string
          department: string
          email?: string | null
          expected_weekly_hours?: number
          full_name: string
          id?: string
          kpi_role: string
          schedule_days?: string[]
          shift_end?: string
          shift_start?: string
          start_date?: string | null
          title: string
          updated_at?: string
          user_id?: string | null
        }
        Update: {
          active?: boolean
          break_minutes?: number
          created_at?: string
          department?: string
          email?: string | null
          expected_weekly_hours?: number
          full_name?: string
          id?: string
          kpi_role?: string
          schedule_days?: string[]
          shift_end?: string
          shift_start?: string
          start_date?: string | null
          title?: string
          updated_at?: string
          user_id?: string | null
        }
        Relationships: []
      }
      shifts: {
        Row: {
          clock_in: string
          clock_out: string | null
          daily_kpi: Json | null
          id: string
          user_id: string
          user_name: string
          version: number
        }
        ComputedFields: never
        Insert: {
          clock_in?: string
          clock_out?: string | null
          daily_kpi?: Json | null
          id?: string
          user_id: string
          user_name: string
          version?: number
        }
        Update: {
          clock_in?: string
          clock_out?: string | null
          daily_kpi?: Json | null
          id?: string
          user_id?: string
          user_name?: string
          version?: number
        }
        Relationships: []
      }
      user_roles: {
        Row: {
          created_at: string
          email: string | null
          id: string
          profile_id: string | null
          role: Database["public"]["Enums"]["app_role"]
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          email?: string | null
          id?: string
          profile_id?: string | null
          role: Database["public"]["Enums"]["app_role"]
          user_id?: string | null
        }
        Update: {
          created_at?: string
          email?: string | null
          id?: string
          profile_id?: string | null
          role?: Database["public"]["Enums"]["app_role"]
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "user_roles_profile_id_fkey"
            columns: ["profile_id"]
            isOneToOne: true
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      weekly_kpis: {
        Row: {
          completed: number
          follow_ups: number
          id: string
          notes: string
          submitted_at: string
          user_id: string
          user_name: string
          week_ending: string
        }
        ComputedFields: never
        Insert: {
          completed: number
          follow_ups: number
          id?: string
          notes: string
          submitted_at?: string
          user_id: string
          user_name: string
          week_ending: string
        }
        Update: {
          completed?: number
          follow_ups?: number
          id?: string
          notes?: string
          submitted_at?: string
          user_id?: string
          user_name?: string
          week_ending?: string
        }
        Relationships: []
      }
      workspace_records: {
        Row: {
          created_by: string | null
          data: NonNullable<Json>
          id: string
          manager_only: boolean
          owner_only: boolean
          section: string
          updated_at: string
          version: number
        }
        ComputedFields: never
        Insert: {
          created_by?: string | null
          data?: NonNullable<Json>
          id: string
          manager_only?: boolean
          owner_only?: boolean
          section: string
          updated_at?: string
          version?: number
        }
        Update: {
          created_by?: string | null
          data?: NonNullable<Json>
          id?: string
          manager_only?: boolean
          owner_only?: boolean
          section?: string
          updated_at?: string
          version?: number
        }
        Relationships: []
      }
      workspace_settings: {
        Row: {
          id: string
          require_profile: boolean
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          id: string
          require_profile?: boolean
          updated_at?: string
        }
        Update: {
          id?: string
          require_profile?: boolean
          updated_at?: string
        }
        Relationships: []
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      ensure_current_user: {
        Args: Record<PropertyKey, never>
        Returns: undefined
      }
      get_team_directory: {
        Args: Record<PropertyKey, never>
        Returns: {
          department: string
          full_name: string
          title: string
        }[]
      }
      has_role: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"]
          _user_id: string
        }
        Returns: boolean
      }
      has_workspace_access: {
        Args: Record<PropertyKey, never>
        Returns: boolean
      }
      is_owner: { Args: Record<PropertyKey, never>; Returns: boolean }
      link_auth_user: {
        Args: { _email: string; _user_id: string }
        Returns: undefined
      }
    }
    Enums: {
      app_role: "owner" | "manager" | "employee"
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
      app_role: ["owner", "manager", "employee"],
    },
  },
} as const
