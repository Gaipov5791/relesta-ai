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
    PostgrestVersion: "14.18"
  }
  public: {
    Tables: {
      channels: {
        Row: {
          external_id: string | null
          id: string
          is_active: boolean
          locale: string
          name: string
          platform: string
        }
        Insert: {
          external_id?: string | null
          id?: string
          is_active?: boolean
          locale?: string
          name: string
          platform?: string
        }
        Update: {
          external_id?: string | null
          id?: string
          is_active?: boolean
          locale?: string
          name?: string
          platform?: string
        }
        Relationships: []
      }
      leads: {
        Row: {
          consent_at: string | null
          created_at: string
          id: string
          name: string
          notes: string
          object_id: string | null
          phone: string | null
          source_channel_id: string | null
          source_cta: string | null
          source_locale: string | null
          source_post_id: string | null
          status: string
          telegram_user_id: number | null
        }
        Insert: {
          consent_at?: string | null
          created_at?: string
          id?: string
          name: string
          notes?: string
          object_id?: string | null
          phone?: string | null
          source_channel_id?: string | null
          source_cta?: string | null
          source_locale?: string | null
          source_post_id?: string | null
          status?: string
          telegram_user_id?: number | null
        }
        Update: {
          consent_at?: string | null
          created_at?: string
          id?: string
          name?: string
          notes?: string
          object_id?: string | null
          phone?: string | null
          source_channel_id?: string | null
          source_cta?: string | null
          source_locale?: string | null
          source_post_id?: string | null
          status?: string
          telegram_user_id?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "leads_object_id_fkey"
            columns: ["object_id"]
            isOneToOne: false
            referencedRelation: "objects"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "leads_source_channel_id_fkey"
            columns: ["source_channel_id"]
            isOneToOne: false
            referencedRelation: "channels"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "leads_source_post_id_fkey"
            columns: ["source_post_id"]
            isOneToOne: false
            referencedRelation: "posts"
            referencedColumns: ["id"]
          },
        ]
      }
      objects: {
        Row: {
          city: string
          completion: string
          country_code: string
          created_at: string
          currency: string
          developer: string
          file_urls: string[]
          files_total: number
          files_uploaded: number
          id: string
          installment: string
          location: string
          photo_urls: string[]
          price: number
          source_notes: string
          status: string
          title: string
          video_urls: string[]
          yield_pct: number | null
        }
        Insert: {
          city?: string
          completion?: string
          country_code: string
          created_at?: string
          currency?: string
          developer?: string
          file_urls?: string[]
          files_total?: number
          files_uploaded?: number
          id?: string
          installment?: string
          location?: string
          photo_urls?: string[]
          price?: number
          source_notes?: string
          status?: string
          title: string
          video_urls?: string[]
          yield_pct?: number | null
        }
        Update: {
          city?: string
          completion?: string
          country_code?: string
          created_at?: string
          currency?: string
          developer?: string
          file_urls?: string[]
          files_total?: number
          files_uploaded?: number
          id?: string
          installment?: string
          location?: string
          photo_urls?: string[]
          price?: number
          source_notes?: string
          status?: string
          title?: string
          video_urls?: string[]
          yield_pct?: number | null
        }
        Relationships: []
      }
      post_translations: {
        Row: {
          body: string
          id: string
          locale: string
          post_id: string
          review_status: string
          reviewed_at: string | null
          reviewed_by: string | null
          title: string
        }
        Insert: {
          body?: string
          id?: string
          locale: string
          post_id: string
          review_status?: string
          reviewed_at?: string | null
          reviewed_by?: string | null
          title?: string
        }
        Update: {
          body?: string
          id?: string
          locale?: string
          post_id?: string
          review_status?: string
          reviewed_at?: string | null
          reviewed_by?: string | null
          title?: string
        }
        Relationships: [
          {
            foreignKeyName: "post_translations_post_id_fkey"
            columns: ["post_id"]
            isOneToOne: false
            referencedRelation: "posts"
            referencedColumns: ["id"]
          },
        ]
      }
      posts: {
        Row: {
          channel_id: string | null
          created_at: string
          disclaimer: string
          edit_count: number
          external_message_id: string | null
          id: string
          number: number
          object_id: string | null
          published_at: string | null
          review_started_at: string | null
          scheduled_at: string | null
          status: string
          type: string
        }
        Insert: {
          channel_id?: string | null
          created_at?: string
          disclaimer?: string
          edit_count?: number
          external_message_id?: string | null
          id?: string
          number?: number
          object_id?: string | null
          published_at?: string | null
          review_started_at?: string | null
          scheduled_at?: string | null
          status?: string
          type: string
        }
        Update: {
          channel_id?: string | null
          created_at?: string
          disclaimer?: string
          edit_count?: number
          external_message_id?: string | null
          id?: string
          number?: number
          object_id?: string | null
          published_at?: string | null
          review_started_at?: string | null
          scheduled_at?: string | null
          status?: string
          type?: string
        }
        Relationships: [
          {
            foreignKeyName: "posts_channel_id_fkey"
            columns: ["channel_id"]
            isOneToOne: false
            referencedRelation: "channels"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "posts_object_id_fkey"
            columns: ["object_id"]
            isOneToOne: false
            referencedRelation: "objects"
            referencedColumns: ["id"]
          },
        ]
      }
      team_members: {
        Row: {
          created_at: string
          user_id: string
        }
        Insert: {
          created_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          user_id?: string
        }
        Relationships: []
      }
      templates: {
        Row: {
          batch_target: number
          glossary_refs: string[]
          id: string
          locale: string
          system_prompt: string
          type: string
          version: number
        }
        Insert: {
          batch_target?: number
          glossary_refs?: string[]
          id?: string
          locale: string
          system_prompt: string
          type: string
          version?: number
        }
        Update: {
          batch_target?: number
          glossary_refs?: string[]
          id?: string
          locale?: string
          system_prompt?: string
          type?: string
          version?: number
        }
        Relationships: []
      }
      units: {
        Row: {
          area_m2: number | null
          created_at: string
          currency: string
          floor: number | null
          id: string
          kind: string
          number: string
          object_id: string
          price: number
          status: string
          view: string
        }
        Insert: {
          area_m2?: number | null
          created_at?: string
          currency?: string
          floor?: number | null
          id?: string
          kind?: string
          number?: string
          object_id: string
          price?: number
          status?: string
          view?: string
        }
        Update: {
          area_m2?: number | null
          created_at?: string
          currency?: string
          floor?: number | null
          id?: string
          kind?: string
          number?: string
          object_id?: string
          price?: number
          status?: string
          view?: string
        }
        Relationships: [
          {
            foreignKeyName: "units_object_id_fkey"
            columns: ["object_id"]
            isOneToOne: false
            referencedRelation: "objects"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      create_bilingual_post: {
        Args: {
          _channel_id: string
          _content: Json
          _object_id: string
          _type: string
        }
        Returns: Json
      }
      create_content_post: { Args: { _input: Json }; Returns: Json }
      edit_content_post: { Args: { _input: Json }; Returns: undefined }
      is_team_member: { Args: { _user_id: string }; Returns: boolean }
      save_publication: {
        Args: {
          _action: string
          _channel_id: string
          _content: Json
          _disclaimer: string
          _post_id: string
          _scheduled_at: string
        }
        Returns: undefined
      }
    }
    Enums: {
      [_ in never]: never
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
    Enums: {},
  },
} as const
