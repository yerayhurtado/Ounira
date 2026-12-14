export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[];

export type Database = {
  graphql_public: {
    Tables: {
      [_ in never]: never;
    };
    Views: {
      [_ in never]: never;
    };
    Functions: {
      graphql: {
        Args: { extensions?: Json; operationName?: string; query?: string; variables?: Json };
        Returns: Json;
      };
    };
    Enums: {
      [_ in never]: never;
    };
    CompositeTypes: {
      [_ in never]: never;
    };
  };
  public: {
    Tables: {
      custody_schedules: {
        Row: {
          days: string[];
          family_id: string;
          starts_on: string;
          timezone: string;
          updated_at: string;
          updated_by: string | null;
          weeks: number;
        };
        ComputedFields: never;
        Insert: {
          days: string[];
          family_id: string;
          starts_on: string;
          timezone?: string;
          updated_at?: string;
          updated_by?: string | null;
          weeks: number;
        };
        Update: {
          days?: string[];
          family_id?: string;
          starts_on?: string;
          timezone?: string;
          updated_at?: string;
          updated_by?: string | null;
          weeks?: number;
        };
        Relationships: [
          {
            foreignKeyName: 'custody_schedules_family_id_fkey';
            columns: ['family_id'];
            isOneToOne: true;
            referencedRelation: 'families';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'custody_schedules_updated_by_fkey';
            columns: ['updated_by'];
            isOneToOne: false;
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
        ];
      };
      daily_check_ins: {
        Row: {
          answered_at: string | null;
          day: string | null;
          family_id: string;
          mood: string | null;
          reminded_on: string | null;
          started_at: string;
          timezone: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          answered_at?: string | null;
          day?: string | null;
          family_id: string;
          mood?: string | null;
          reminded_on?: string | null;
          started_at?: string;
          timezone?: string;
          user_id: string;
        };
        Update: {
          answered_at?: string | null;
          day?: string | null;
          family_id?: string;
          mood?: string | null;
          reminded_on?: string | null;
          started_at?: string;
          timezone?: string;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'daily_check_ins_family_id_fkey';
            columns: ['family_id'];
            isOneToOne: false;
            referencedRelation: 'families';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'daily_check_ins_user_id_fkey';
            columns: ['user_id'];
            isOneToOne: false;
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
        ];
      };
      event_participants: {
        Row: {
          attendance_status: string;
          event_id: string;
          id: string;
          is_responsible: boolean;
          responded_at: string | null;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          attendance_status?: string;
          event_id: string;
          id?: string;
          is_responsible?: boolean;
          responded_at?: string | null;
          user_id: string;
        };
        Update: {
          attendance_status?: string;
          event_id?: string;
          id?: string;
          is_responsible?: boolean;
          responded_at?: string | null;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'event_participants_event_id_fkey';
            columns: ['event_id'];
            isOneToOne: false;
            referencedRelation: 'events';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'event_participants_user_id_fkey';
            columns: ['user_id'];
            isOneToOne: false;
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
        ];
      };
      event_series: {
        Row: {
          all_day: boolean;
          charge: string;
          created_at: string;
          created_by: string | null;
          description: string | null;
          duration_minutes: number;
          ends_on: string | null;
          every_weeks: number;
          family_id: string;
          generated_until: string | null;
          id: string;
          location_label: string | null;
          participant_ids: string[];
          responsible_ids: string[];
          start_time: string;
          starts_on: string;
          timezone: string;
          title: string;
          updated_at: string;
          weekdays: number[];
        };
        ComputedFields: never;
        Insert: {
          all_day?: boolean;
          charge?: string;
          created_at?: string;
          created_by?: string | null;
          description?: string | null;
          duration_minutes?: number;
          ends_on?: string | null;
          every_weeks?: number;
          family_id: string;
          generated_until?: string | null;
          id?: string;
          location_label?: string | null;
          participant_ids?: string[];
          responsible_ids?: string[];
          start_time?: string;
          starts_on: string;
          timezone?: string;
          title: string;
          updated_at?: string;
          weekdays: number[];
        };
        Update: {
          all_day?: boolean;
          charge?: string;
          created_at?: string;
          created_by?: string | null;
          description?: string | null;
          duration_minutes?: number;
          ends_on?: string | null;
          every_weeks?: number;
          family_id?: string;
          generated_until?: string | null;
          id?: string;
          location_label?: string | null;
          participant_ids?: string[];
          responsible_ids?: string[];
          start_time?: string;
          starts_on?: string;
          timezone?: string;
          title?: string;
          updated_at?: string;
          weekdays?: number[];
        };
        Relationships: [
          {
            foreignKeyName: 'event_series_created_by_fkey';
            columns: ['created_by'];
            isOneToOne: false;
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'event_series_family_id_fkey';
            columns: ['family_id'];
            isOneToOne: false;
            referencedRelation: 'families';
            referencedColumns: ['id'];
          },
        ];
      };
      events: {
        Row: {
          all_day: boolean;
          created_at: string;
          created_by: string | null;
          description: string | null;
          ends_at: string;
          family_id: string;
          id: string;
          location_label: string | null;
          series_day: string | null;
          series_detached: boolean;
          series_id: string | null;
          starts_at: string;
          timezone: string | null;
          title: string;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          all_day?: boolean;
          created_at?: string;
          created_by?: string | null;
          description?: string | null;
          ends_at: string;
          family_id: string;
          id?: string;
          location_label?: string | null;
          series_day?: string | null;
          series_detached?: boolean;
          series_id?: string | null;
          starts_at: string;
          timezone?: string | null;
          title: string;
          updated_at?: string;
        };
        Update: {
          all_day?: boolean;
          created_at?: string;
          created_by?: string | null;
          description?: string | null;
          ends_at?: string;
          family_id?: string;
          id?: string;
          location_label?: string | null;
          series_day?: string | null;
          series_detached?: boolean;
          series_id?: string | null;
          starts_at?: string;
          timezone?: string | null;
          title?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'events_created_by_fkey';
            columns: ['created_by'];
            isOneToOne: false;
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'events_family_id_fkey';
            columns: ['family_id'];
            isOneToOne: false;
            referencedRelation: 'families';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'events_series_id_fkey';
            columns: ['series_id'];
            isOneToOne: false;
            referencedRelation: 'event_series';
            referencedColumns: ['id'];
          },
        ];
      };
      families: {
        Row: {
          avatar_url: string | null;
          cares_for: string[];
          created_at: string;
          created_by: string;
          id: string;
          name: string;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          avatar_url?: string | null;
          cares_for?: string[];
          created_at?: string;
          created_by: string;
          id?: string;
          name: string;
          updated_at?: string;
        };
        Update: {
          avatar_url?: string | null;
          cares_for?: string[];
          created_at?: string;
          created_by?: string;
          id?: string;
          name?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'families_created_by_fkey';
            columns: ['created_by'];
            isOneToOne: false;
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
        ];
      };
      family_audit_log: {
        Row: {
          action: string;
          actor_id: string | null;
          created_at: string;
          details: NonNullable<Json>;
          family_id: string;
          id: string;
          target_user_id: string | null;
        };
        ComputedFields: never;
        Insert: {
          action: string;
          actor_id?: string | null;
          created_at?: string;
          details?: NonNullable<Json>;
          family_id: string;
          id?: string;
          target_user_id?: string | null;
        };
        Update: {
          action?: string;
          actor_id?: string | null;
          created_at?: string;
          details?: NonNullable<Json>;
          family_id?: string;
          id?: string;
          target_user_id?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: 'family_audit_log_actor_id_fkey';
            columns: ['actor_id'];
            isOneToOne: false;
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'family_audit_log_family_id_fkey';
            columns: ['family_id'];
            isOneToOne: false;
            referencedRelation: 'families';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'family_audit_log_target_user_id_fkey';
            columns: ['target_user_id'];
            isOneToOne: false;
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
        ];
      };
      family_members: {
        Row: {
          family_id: string;
          id: string;
          joined_at: string;
          kind: string;
          role: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          family_id: string;
          id?: string;
          joined_at?: string;
          kind?: string;
          role: string;
          user_id: string;
        };
        Update: {
          family_id?: string;
          id?: string;
          joined_at?: string;
          kind?: string;
          role?: string;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'family_members_family_id_fkey';
            columns: ['family_id'];
            isOneToOne: false;
            referencedRelation: 'families';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'family_members_user_id_fkey';
            columns: ['user_id'];
            isOneToOne: false;
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
        ];
      };
      invitations: {
        Row: {
          accepted_at: string | null;
          accepted_by: string | null;
          created_at: string;
          created_by: string;
          expires_at: string;
          family_id: string;
          id: string;
          revoked_at: string | null;
          role: string;
          status: string;
          token_hash: string;
        };
        ComputedFields: never;
        Insert: {
          accepted_at?: string | null;
          accepted_by?: string | null;
          created_at?: string;
          created_by: string;
          expires_at: string;
          family_id: string;
          id?: string;
          revoked_at?: string | null;
          role: string;
          status?: string;
          token_hash: string;
        };
        Update: {
          accepted_at?: string | null;
          accepted_by?: string | null;
          created_at?: string;
          created_by?: string;
          expires_at?: string;
          family_id?: string;
          id?: string;
          revoked_at?: string | null;
          role?: string;
          status?: string;
          token_hash?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'invitations_accepted_by_fkey';
            columns: ['accepted_by'];
            isOneToOne: false;
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'invitations_created_by_fkey';
            columns: ['created_by'];
            isOneToOne: false;
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'invitations_family_id_fkey';
            columns: ['family_id'];
            isOneToOne: false;
            referencedRelation: 'families';
            referencedColumns: ['id'];
          },
        ];
      };
      location_shares: {
        Row: {
          accuracy_meters: number | null;
          family_id: string;
          id: string;
          latitude: number | null;
          longitude: number | null;
          paused_at: string | null;
          recorded_at: string | null;
          started_at: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          accuracy_meters?: number | null;
          family_id: string;
          id?: string;
          latitude?: number | null;
          longitude?: number | null;
          paused_at?: string | null;
          recorded_at?: string | null;
          started_at?: string;
          user_id: string;
        };
        Update: {
          accuracy_meters?: number | null;
          family_id?: string;
          id?: string;
          latitude?: number | null;
          longitude?: number | null;
          paused_at?: string | null;
          recorded_at?: string | null;
          started_at?: string;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'location_shares_family_id_fkey';
            columns: ['family_id'];
            isOneToOne: false;
            referencedRelation: 'families';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'location_shares_user_id_fkey';
            columns: ['user_id'];
            isOneToOne: false;
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
        ];
      };
      medication_intakes: {
        Row: {
          answered_at: string | null;
          due_at: string;
          escalated_at: string | null;
          family_id: string;
          id: string;
          items: NonNullable<Json>;
          reminded_at: string | null;
          status: string | null;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          answered_at?: string | null;
          due_at: string;
          escalated_at?: string | null;
          family_id: string;
          id?: string;
          items: NonNullable<Json>;
          reminded_at?: string | null;
          status?: string | null;
          user_id: string;
        };
        Update: {
          answered_at?: string | null;
          due_at?: string;
          escalated_at?: string | null;
          family_id?: string;
          id?: string;
          items?: NonNullable<Json>;
          reminded_at?: string | null;
          status?: string | null;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'medication_intakes_family_id_fkey';
            columns: ['family_id'];
            isOneToOne: false;
            referencedRelation: 'families';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'medication_intakes_user_id_fkey';
            columns: ['user_id'];
            isOneToOne: false;
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
        ];
      };
      medications: {
        Row: {
          buy_reminded_on: string | null;
          created_at: string;
          created_by: string | null;
          dose: string;
          ends_on: string | null;
          family_id: string;
          id: string;
          name: string;
          out_of_stock_at: string | null;
          times: string[];
          timezone: string;
          updated_at: string;
          user_id: string;
          weekdays: number[];
        };
        ComputedFields: never;
        Insert: {
          buy_reminded_on?: string | null;
          created_at?: string;
          created_by?: string | null;
          dose: string;
          ends_on?: string | null;
          family_id: string;
          id?: string;
          name: string;
          out_of_stock_at?: string | null;
          times: string[];
          timezone?: string;
          updated_at?: string;
          user_id: string;
          weekdays?: number[];
        };
        Update: {
          buy_reminded_on?: string | null;
          created_at?: string;
          created_by?: string | null;
          dose?: string;
          ends_on?: string | null;
          family_id?: string;
          id?: string;
          name?: string;
          out_of_stock_at?: string | null;
          times?: string[];
          timezone?: string;
          updated_at?: string;
          user_id?: string;
          weekdays?: number[];
        };
        Relationships: [
          {
            foreignKeyName: 'medications_created_by_fkey';
            columns: ['created_by'];
            isOneToOne: false;
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'medications_family_id_fkey';
            columns: ['family_id'];
            isOneToOne: false;
            referencedRelation: 'families';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'medications_user_id_fkey';
            columns: ['user_id'];
            isOneToOne: false;
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
        ];
      };
      notification_preferences: {
        Row: {
          events: boolean;
          family: boolean;
          location: boolean;
          medication: boolean;
          push: boolean;
          responses: boolean;
          updated_at: string;
          user_id: string;
          wellbeing: boolean;
        };
        ComputedFields: never;
        Insert: {
          events?: boolean;
          family?: boolean;
          location?: boolean;
          medication?: boolean;
          push?: boolean;
          responses?: boolean;
          updated_at?: string;
          user_id: string;
          wellbeing?: boolean;
        };
        Update: {
          events?: boolean;
          family?: boolean;
          location?: boolean;
          medication?: boolean;
          push?: boolean;
          responses?: boolean;
          updated_at?: string;
          user_id?: string;
          wellbeing?: boolean;
        };
        Relationships: [
          {
            foreignKeyName: 'notification_preferences_user_id_fkey';
            columns: ['user_id'];
            isOneToOne: true;
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
        ];
      };
      notifications: {
        Row: {
          created_at: string;
          data: NonNullable<Json>;
          family_id: string | null;
          id: string;
          read_at: string | null;
          type: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          data?: NonNullable<Json>;
          family_id?: string | null;
          id?: string;
          read_at?: string | null;
          type: string;
          user_id: string;
        };
        Update: {
          created_at?: string;
          data?: NonNullable<Json>;
          family_id?: string | null;
          id?: string;
          read_at?: string | null;
          type?: string;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'notifications_family_id_fkey';
            columns: ['family_id'];
            isOneToOne: false;
            referencedRelation: 'families';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'notifications_user_id_fkey';
            columns: ['user_id'];
            isOneToOne: false;
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
        ];
      };
      profiles: {
        Row: {
          avatar_path: string | null;
          created_at: string;
          display_name: string;
          id: string;
          locale: string;
          timezone: string | null;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          avatar_path?: string | null;
          created_at?: string;
          display_name: string;
          id: string;
          locale?: string;
          timezone?: string | null;
          updated_at?: string;
        };
        Update: {
          avatar_path?: string | null;
          created_at?: string;
          display_name?: string;
          id?: string;
          locale?: string;
          timezone?: string | null;
          updated_at?: string;
        };
        Relationships: [];
      };
      push_tokens: {
        Row: {
          platform: string;
          scheduled_intakes: string[];
          token: string;
          updated_at: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          platform: string;
          scheduled_intakes?: string[];
          token: string;
          updated_at?: string;
          user_id: string;
        };
        Update: {
          platform?: string;
          scheduled_intakes?: string[];
          token?: string;
          updated_at?: string;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'push_tokens_user_id_fkey';
            columns: ['user_id'];
            isOneToOne: false;
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
        ];
      };
    };
    Views: {
      [_ in never]: never;
    };
    Functions: {
      accept_invitation: {
        Args: { p_code: string };
        Returns: {
          family_id: string;
          status: string;
        }[];
      };
      answer_daily_check_in: { Args: { p_mood: string; p_timezone: string }; Returns: number };
      answer_intake: { Args: { p_id: string; p_status: string }; Returns: undefined };
      create_event: {
        Args: {
          p_all_day: boolean;
          p_description: string;
          p_ends_at: string;
          p_family_id: string;
          p_location_label: string;
          p_participant_ids: string[];
          p_responsible_ids: string[];
          p_starts_at: string;
          p_timezone: string;
          p_title: string;
        };
        Returns: string;
      };
      create_family: { Args: { p_cares_for?: string[]; p_name: string }; Returns: string };
      create_invitation: {
        Args: { p_family_id: string; p_role: string };
        Returns: {
          code: string;
          expires_at: string;
          invitation_id: string;
        }[];
      };
      delete_event: { Args: { p_event_id: string }; Returns: undefined };
      delete_event_series: { Args: { p_series_id: string }; Returns: undefined };
      delete_family: { Args: { p_family_id: string; p_name: string }; Returns: undefined };
      delete_medication: { Args: { p_id: string }; Returns: undefined };
      get_family_members: {
        Args: { p_family_id: string };
        Returns: {
          avatar_path: string;
          display_name: string;
          joined_at: string;
          kind: string;
          role: string;
          user_id: string;
        }[];
      };
      leave_family: { Args: { p_family_id: string }; Returns: undefined };
      pause_location_share: { Args: { p_family_id: string }; Returns: undefined };
      publish_location: {
        Args: { p_accuracy_meters: number; p_latitude: number; p_longitude: number };
        Returns: number;
      };
      register_push_token: { Args: { p_platform: string; p_token: string }; Returns: undefined };
      remove_family_member: {
        Args: { p_family_id: string; p_user_id: string };
        Returns: undefined;
      };
      report_scheduled_intakes: { Args: { p_due: string[]; p_token: string }; Returns: undefined };
      respond_to_event: { Args: { p_event_id: string; p_status: string }; Returns: undefined };
      revoke_invitation: { Args: { p_invitation_id: string }; Returns: undefined };
      save_custody: {
        Args: {
          p_days: string[];
          p_family_id: string;
          p_starts_on: string;
          p_timezone: string;
          p_weeks: number;
        };
        Returns: undefined;
      };
      save_event_series: {
        Args: {
          p_all_day: boolean;
          p_charge: string;
          p_description: string;
          p_duration_minutes: number;
          p_ends_on: string;
          p_every_weeks: number;
          p_family_id: string;
          p_id: string;
          p_location_label: string;
          p_participant_ids: string[];
          p_responsible_ids: string[];
          p_start_time: string;
          p_starts_on: string;
          p_timezone: string;
          p_title: string;
          p_weekdays: number[];
        };
        Returns: string;
      };
      save_medication: {
        Args: {
          p_dose: string;
          p_ends_on?: string;
          p_family_id: string;
          p_id: string;
          p_name: string;
          p_times: string[];
          p_timezone: string;
          p_user_id: string;
          p_weekdays: number[];
        };
        Returns: string;
      };
      set_medication_stock: { Args: { p_id: string; p_out: boolean }; Returns: undefined };
      set_member_kind: {
        Args: { p_family_id: string; p_kind: string; p_user_id: string };
        Returns: undefined;
      };
      start_daily_check_in: {
        Args: { p_family_id: string; p_timezone: string };
        Returns: undefined;
      };
      start_location_share: { Args: { p_family_id: string }; Returns: undefined };
      stop_daily_check_in: { Args: { p_family_id: string }; Returns: undefined };
      take_event_charge: { Args: { p_event_id: string }; Returns: undefined };
      unregister_push_token: { Args: { p_token: string }; Returns: undefined };
      update_event: {
        Args: {
          p_all_day: boolean;
          p_description: string;
          p_ends_at: string;
          p_event_id: string;
          p_location_label: string;
          p_participant_ids: string[];
          p_responsible_ids: string[];
          p_starts_at: string;
          p_timezone: string;
          p_title: string;
        };
        Returns: undefined;
      };
      update_member_role: {
        Args: { p_family_id: string; p_role: string; p_user_id: string };
        Returns: undefined;
      };
    };
    Enums: {
      [_ in never]: never;
    };
    CompositeTypes: {
      [_ in never]: never;
    };
  };
};

type DatabaseWithoutInternals = Omit<Database, '__InternalSupabase'>;

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, 'public'>];

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema['Tables'] & DefaultSchema['Views'])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Tables'] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Views'])
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Tables'] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Views'])[TableName] extends {
      Row: infer R;
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema['Tables'] & DefaultSchema['Views'])
    ? (DefaultSchema['Tables'] & DefaultSchema['Views'])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R;
      }
      ? R
      : never
    : never;

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    keyof DefaultSchema['Tables'] | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Tables']
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Tables'][TableName] extends {
      Insert: infer I;
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema['Tables']
    ? DefaultSchema['Tables'][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I;
      }
      ? I
      : never
    : never;

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    keyof DefaultSchema['Tables'] | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Tables']
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Tables'][TableName] extends {
      Update: infer U;
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema['Tables']
    ? DefaultSchema['Tables'][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U;
      }
      ? U
      : never
    : never;

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    keyof DefaultSchema['Enums'] | { schema: keyof DatabaseWithoutInternals },
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions['schema']]['Enums']
    : never) = never,
> = DefaultSchemaEnumNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions['schema']]['Enums'][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema['Enums']
    ? DefaultSchema['Enums'][DefaultSchemaEnumNameOrOptions]
    : never;

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    keyof DefaultSchema['CompositeTypes'] | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions['schema']]['CompositeTypes']
    : never) = never,
> = PublicCompositeTypeNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions['schema']]['CompositeTypes'][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema['CompositeTypes']
    ? DefaultSchema['CompositeTypes'][PublicCompositeTypeNameOrOptions]
    : never;

export const Constants = {
  graphql_public: {
    Enums: {},
  },
  public: {
    Enums: {},
  },
} as const;
