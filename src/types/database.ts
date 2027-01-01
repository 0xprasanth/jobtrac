export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[]

export type Database = {
  public: {
    Tables: {
      applications: {
        Row: {
          company: string
          created_at: string
          custom_fields: NonNullable<Json>
          date_applied: string
          id: string
          notes: string | null
          position: string
          resume_id: string | null
          salary: number | null
          status_id: string
          updated_at: string
          user_id: string
          website: string | null
        }
        ComputedFields: never
        Insert: {
          company: string
          created_at?: string
          custom_fields?: NonNullable<Json>
          date_applied?: string
          id?: string
          notes?: string | null
          position: string
          resume_id?: string | null
          salary?: number | null
          status_id: string
          updated_at?: string
          user_id?: string
          website?: string | null
        }
        Update: {
          company?: string
          created_at?: string
          custom_fields?: NonNullable<Json>
          date_applied?: string
          id?: string
          notes?: string | null
          position?: string
          resume_id?: string | null
          salary?: number | null
          status_id?: string
          updated_at?: string
          user_id?: string
          website?: string | null
        }
        Relationships: [
          {
            foreignKeyName: 'applications_user_id_resume_id_fkey'
            columns: ['user_id', 'resume_id']
            isOneToOne: false
            referencedRelation: 'dropdown_options'
            referencedColumns: ['user_id', 'id']
          },
          {
            foreignKeyName: 'applications_user_id_status_id_fkey'
            columns: ['user_id', 'status_id']
            isOneToOne: false
            referencedRelation: 'dropdown_options'
            referencedColumns: ['user_id', 'id']
          },
        ]
      }
      column_definitions: {
        Row: {
          display_order: number
          field_type: Database['public']['Enums']['field_type']
          id: string
          is_archived: boolean
          is_visible: boolean
          name: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          display_order?: number
          field_type: Database['public']['Enums']['field_type']
          id?: string
          is_archived?: boolean
          is_visible?: boolean
          name: string
          user_id?: string
        }
        Update: {
          display_order?: number
          field_type?: Database['public']['Enums']['field_type']
          id?: string
          is_archived?: boolean
          is_visible?: boolean
          name?: string
          user_id?: string
        }
        Relationships: []
      }
      dropdown_options: {
        Row: {
          color: string | null
          column_id: string | null
          display_order: number
          id: string
          is_archived: boolean
          kind: Database['public']['Enums']['option_kind']
          label: string
          status_key: Database['public']['Enums']['status_key'] | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          color?: string | null
          column_id?: string | null
          display_order?: number
          id?: string
          is_archived?: boolean
          kind: Database['public']['Enums']['option_kind']
          label: string
          status_key?: Database['public']['Enums']['status_key'] | null
          user_id?: string
        }
        Update: {
          color?: string | null
          column_id?: string | null
          display_order?: number
          id?: string
          is_archived?: boolean
          kind?: Database['public']['Enums']['option_kind']
          label?: string
          status_key?: Database['public']['Enums']['status_key'] | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: 'dropdown_options_user_id_column_id_fkey'
            columns: ['user_id', 'column_id']
            isOneToOne: false
            referencedRelation: 'column_definitions'
            referencedColumns: ['user_id', 'id']
          },
        ]
      }
      status_history: {
        Row: {
          application_id: string
          changed_at: string
          id: string
          sequence: number
          status_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          application_id: string
          changed_at?: string
          id?: string
          sequence: number
          status_id: string
          user_id: string
        }
        Update: {
          application_id?: string
          changed_at?: string
          id?: string
          sequence?: number
          status_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: 'status_history_user_id_application_id_fkey'
            columns: ['user_id', 'application_id']
            isOneToOne: false
            referencedRelation: 'applications'
            referencedColumns: ['user_id', 'id']
          },
          {
            foreignKeyName: 'status_history_user_id_status_id_fkey'
            columns: ['user_id', 'status_id']
            isOneToOne: false
            referencedRelation: 'dropdown_options'
            referencedColumns: ['user_id', 'id']
          },
        ]
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      restrict_signup_domains: { Args: { event: Json }; Returns: Json }
      ensure_default_statuses: { Args: Record<PropertyKey, never>; Returns: undefined }
    }
    Enums: {
      field_type: 'text' | 'number' | 'dropdown' | 'date' | 'checkbox' | 'url'
      option_kind: 'status' | 'resume' | 'custom'
      status_key:
        | 'applied'
        | 'screening'
        | 'assessment'
        | 'interview'
        | 'offer'
        | 'rejected'
        | 'ghosted'
        | 'withdrawn'
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
}

type DatabaseWithoutInternals = Omit<Database, '__InternalSupabase'>

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, 'public'>]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema['Tables'] & DefaultSchema['Views'])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Tables'] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Views'])
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Tables'] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Views'])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema['Tables'] & DefaultSchema['Views'])
    ? (DefaultSchema['Tables'] & DefaultSchema['Views'])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R
      }
      ? R
      : never
    : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    keyof DefaultSchema['Tables'] | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Tables']
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Tables'][TableName] extends {
      Insert: infer I
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema['Tables']
    ? DefaultSchema['Tables'][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I
      }
      ? I
      : never
    : never

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    keyof DefaultSchema['Tables'] | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Tables']
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Tables'][TableName] extends {
      Update: infer U
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema['Tables']
    ? DefaultSchema['Tables'][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U
      }
      ? U
      : never
    : never

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    keyof DefaultSchema['Enums'] | { schema: keyof DatabaseWithoutInternals },
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions['schema']]['Enums']
    : never) = never,
> = DefaultSchemaEnumNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions['schema']]['Enums'][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema['Enums']
    ? DefaultSchema['Enums'][DefaultSchemaEnumNameOrOptions]
    : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    keyof DefaultSchema['CompositeTypes'] | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions['schema']]['CompositeTypes']
    : never) = never,
> = PublicCompositeTypeNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions['schema']]['CompositeTypes'][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema['CompositeTypes']
    ? DefaultSchema['CompositeTypes'][PublicCompositeTypeNameOrOptions]
    : never

export const Constants = {
  public: {
    Enums: {
      field_type: ['text', 'number', 'dropdown', 'date', 'checkbox', 'url'],
      option_kind: ['status', 'resume', 'custom'],
      status_key: [
        'applied',
        'screening',
        'assessment',
        'interview',
        'offer',
        'rejected',
        'ghosted',
        'withdrawn',
      ],
    },
  },
} as const
