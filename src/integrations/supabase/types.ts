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
      broadcast_campaigns: {
        Row: {
          batch_size: number | null
          created_at: string
          daily_limit: number
          id: string
          message_template_id: string | null
          partner_id: string | null
          test_mode: boolean
        }
        Insert: {
          batch_size?: number | null
          created_at?: string
          daily_limit?: number
          id?: string
          message_template_id?: string | null
          partner_id?: string | null
          test_mode?: boolean
        }
        Update: {
          batch_size?: number | null
          created_at?: string
          daily_limit?: number
          id?: string
          message_template_id?: string | null
          partner_id?: string | null
          test_mode?: boolean
        }
        Relationships: [
          {
            foreignKeyName: "broadcast_campaigns_message_template_id_fkey"
            columns: ["message_template_id"]
            isOneToOne: false
            referencedRelation: "message_templates"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "broadcast_campaigns_partner_id_fkey"
            columns: ["partner_id"]
            isOneToOne: false
            referencedRelation: "partners"
            referencedColumns: ["id"]
          },
        ]
      }
      broadcast_contacts: {
        Row: {
          consent: boolean
          consent_confirmed_at: string | null
          consent_confirmed_by: string | null
          id: string
          imported_at: string
          locale: string | null
          name: string
          notes: string
          partner_id: string | null
          phone_e164: string
          source: string
          status: string
        }
        Insert: {
          consent?: boolean
          consent_confirmed_at?: string | null
          consent_confirmed_by?: string | null
          id?: string
          imported_at?: string
          locale?: string | null
          name?: string
          notes?: string
          partner_id?: string | null
          phone_e164: string
          source?: string
          status?: string
        }
        Update: {
          consent?: boolean
          consent_confirmed_at?: string | null
          consent_confirmed_by?: string | null
          id?: string
          imported_at?: string
          locale?: string | null
          name?: string
          notes?: string
          partner_id?: string | null
          phone_e164?: string
          source?: string
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "broadcast_contacts_partner_id_fkey"
            columns: ["partner_id"]
            isOneToOne: false
            referencedRelation: "partners"
            referencedColumns: ["id"]
          },
        ]
      }
      broadcast_messages: {
        Row: {
          campaign_id: string
          contact_id: string
          created_at: string
          error: string | null
          external_id: string | null
          id: string
          sent_at: string | null
          status: string
        }
        Insert: {
          campaign_id: string
          contact_id: string
          created_at?: string
          error?: string | null
          external_id?: string | null
          id?: string
          sent_at?: string | null
          status?: string
        }
        Update: {
          campaign_id?: string
          contact_id?: string
          created_at?: string
          error?: string | null
          external_id?: string | null
          id?: string
          sent_at?: string | null
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "broadcast_messages_campaign_id_fkey"
            columns: ["campaign_id"]
            isOneToOne: false
            referencedRelation: "broadcast_campaigns"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "broadcast_messages_contact_id_fkey"
            columns: ["contact_id"]
            isOneToOne: false
            referencedRelation: "broadcast_contacts"
            referencedColumns: ["id"]
          },
        ]
      }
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
      deals: {
        Row: {
          created_at: string
          deal_amount: number | null
          developer_id: string | null
          fee_amount: number | null
          fee_rate: number | null
          id: string
          lead_id: string | null
          object_id: string | null
          partner_id: string | null
          partner_share: number | null
          stage: string
          stage_updated_at: string
          team_share: number | null
          unit_id: string | null
        }
        Insert: {
          created_at?: string
          deal_amount?: number | null
          developer_id?: string | null
          fee_amount?: number | null
          fee_rate?: number | null
          id?: string
          lead_id?: string | null
          object_id?: string | null
          partner_id?: string | null
          partner_share?: number | null
          stage?: string
          stage_updated_at?: string
          team_share?: number | null
          unit_id?: string | null
        }
        Update: {
          created_at?: string
          deal_amount?: number | null
          developer_id?: string | null
          fee_amount?: number | null
          fee_rate?: number | null
          id?: string
          lead_id?: string | null
          object_id?: string | null
          partner_id?: string | null
          partner_share?: number | null
          stage?: string
          stage_updated_at?: string
          team_share?: number | null
          unit_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "deals_developer_id_fkey"
            columns: ["developer_id"]
            isOneToOne: false
            referencedRelation: "developers"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "deals_lead_id_fkey"
            columns: ["lead_id"]
            isOneToOne: false
            referencedRelation: "leads"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "deals_object_id_fkey"
            columns: ["object_id"]
            isOneToOne: false
            referencedRelation: "objects"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "deals_partner_id_fkey"
            columns: ["partner_id"]
            isOneToOne: false
            referencedRelation: "partners"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "deals_unit_id_fkey"
            columns: ["unit_id"]
            isOneToOne: false
            referencedRelation: "units"
            referencedColumns: ["id"]
          },
        ]
      }
      deliveries: {
        Row: {
          broadcast_message_id: string | null
          created_at: string
          error: string | null
          external_id: string | null
          id: string
          platform: string
          post_id: string | null
          sent_at: string | null
          status: string
        }
        Insert: {
          broadcast_message_id?: string | null
          created_at?: string
          error?: string | null
          external_id?: string | null
          id?: string
          platform: string
          post_id?: string | null
          sent_at?: string | null
          status?: string
        }
        Update: {
          broadcast_message_id?: string | null
          created_at?: string
          error?: string | null
          external_id?: string | null
          id?: string
          platform?: string
          post_id?: string | null
          sent_at?: string | null
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "deliveries_broadcast_message_id_fkey"
            columns: ["broadcast_message_id"]
            isOneToOne: false
            referencedRelation: "broadcast_messages"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "deliveries_post_id_fkey"
            columns: ["post_id"]
            isOneToOne: false
            referencedRelation: "posts"
            referencedColumns: ["id"]
          },
        ]
      }
      developers: {
        Row: {
          contact: string
          country_code: string | null
          created_at: string
          id: string
          name: string
          notes: string
        }
        Insert: {
          contact?: string
          country_code?: string | null
          created_at?: string
          id?: string
          name: string
          notes?: string
        }
        Update: {
          contact?: string
          country_code?: string | null
          created_at?: string
          id?: string
          name?: string
          notes?: string
        }
        Relationships: []
      }
      leads: {
        Row: {
          broadcast_contact_id: string | null
          broadcast_message_id: string | null
          consent_at: string | null
          created_at: string
          funnel_stage: string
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
          broadcast_contact_id?: string | null
          broadcast_message_id?: string | null
          consent_at?: string | null
          created_at?: string
          funnel_stage?: string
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
          broadcast_contact_id?: string | null
          broadcast_message_id?: string | null
          consent_at?: string | null
          created_at?: string
          funnel_stage?: string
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
            foreignKeyName: "leads_broadcast_contact_id_fkey"
            columns: ["broadcast_contact_id"]
            isOneToOne: false
            referencedRelation: "broadcast_contacts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "leads_broadcast_message_id_fkey"
            columns: ["broadcast_message_id"]
            isOneToOne: false
            referencedRelation: "broadcast_messages"
            referencedColumns: ["id"]
          },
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
      message_templates: {
        Row: {
          approval_status: string
          body: string
          created_at: string
          id: string
          locale: string
          meta_template_id: string | null
          partner_id: string | null
          variables: string[]
        }
        Insert: {
          approval_status?: string
          body?: string
          created_at?: string
          id?: string
          locale?: string
          meta_template_id?: string | null
          partner_id?: string | null
          variables?: string[]
        }
        Update: {
          approval_status?: string
          body?: string
          created_at?: string
          id?: string
          locale?: string
          meta_template_id?: string | null
          partner_id?: string | null
          variables?: string[]
        }
        Relationships: [
          {
            foreignKeyName: "message_templates_partner_id_fkey"
            columns: ["partner_id"]
            isOneToOne: false
            referencedRelation: "partners"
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
      partners: {
        Row: {
          contact: string
          created_at: string
          default_fee_rate: number | null
          id: string
          name: string
          notes: string
          posts_consent: boolean
        }
        Insert: {
          contact?: string
          created_at?: string
          default_fee_rate?: number | null
          id?: string
          name: string
          notes?: string
          posts_consent?: boolean
        }
        Update: {
          contact?: string
          created_at?: string
          default_fee_rate?: number | null
          id?: string
          name?: string
          notes?: string
          posts_consent?: boolean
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
      post_versions: {
        Row: {
          body: string
          created_at: string
          format: string
          id: string
          locale: string
          post_id: string
          title: string
        }
        Insert: {
          body?: string
          created_at?: string
          format: string
          id?: string
          locale: string
          post_id: string
          title?: string
        }
        Update: {
          body?: string
          created_at?: string
          format?: string
          id?: string
          locale?: string
          post_id?: string
          title?: string
        }
        Relationships: [
          {
            foreignKeyName: "post_versions_post_id_fkey"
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
          role: string
          user_id: string
        }
        Insert: {
          created_at?: string
          role?: string
          user_id: string
        }
        Update: {
          created_at?: string
          role?: string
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
      whatsapp_contacts: {
        Row: {
          created_at: string
          id: string
          last_inbound_at: string | null
          name: string
          opted_out: boolean
          opted_out_at: string | null
          phone: string
          updated_at: string
        }
        Insert: {
          created_at?: string
          id?: string
          last_inbound_at?: string | null
          name?: string
          opted_out?: boolean
          opted_out_at?: string | null
          phone: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          id?: string
          last_inbound_at?: string | null
          name?: string
          opted_out?: boolean
          opted_out_at?: string | null
          phone?: string
          updated_at?: string
        }
        Relationships: []
      }
      whatsapp_inbound: {
        Row: {
          body: string
          from_phone: string
          id: string
          msg_type: string
          payload: Json | null
          received_at: string
          wamid: string
        }
        Insert: {
          body?: string
          from_phone: string
          id?: string
          msg_type?: string
          payload?: Json | null
          received_at?: string
          wamid: string
        }
        Update: {
          body?: string
          from_phone?: string
          id?: string
          msg_type?: string
          payload?: Json | null
          received_at?: string
          wamid?: string
        }
        Relationships: []
      }
      whatsapp_messages: {
        Row: {
          created_at: string
          created_by: string | null
          error_code: string | null
          error_message: string | null
          id: string
          payload: Json | null
          phone: string
          status: string
          status_at: string | null
          template_name: string | null
          updated_at: string
          wamid: string | null
        }
        Insert: {
          created_at?: string
          created_by?: string | null
          error_code?: string | null
          error_message?: string | null
          id?: string
          payload?: Json | null
          phone: string
          status?: string
          status_at?: string | null
          template_name?: string | null
          updated_at?: string
          wamid?: string | null
        }
        Update: {
          created_at?: string
          created_by?: string | null
          error_code?: string | null
          error_message?: string | null
          id?: string
          payload?: Json | null
          phone?: string
          status?: string
          status_at?: string | null
          template_name?: string | null
          updated_at?: string
          wamid?: string | null
        }
        Relationships: []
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
      is_team_admin: { Args: { _user_id: string }; Returns: boolean }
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
