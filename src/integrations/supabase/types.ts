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
    PostgrestVersion: "14.5"
  }
  public: {
    Tables: {
      activity_events: {
        Row: {
          actor_id: string | null
          actor_name: string | null
          created_at: string
          entity_id: string | null
          entity_type: string | null
          event_type: string
          id: string
          message: string
          metadata: Json | null
        }
        ComputedFields: never
        Insert: {
          actor_id?: string | null
          actor_name?: string | null
          created_at?: string
          entity_id?: string | null
          entity_type?: string | null
          event_type: string
          id?: string
          message: string
          metadata?: Json | null
        }
        Update: {
          actor_id?: string | null
          actor_name?: string | null
          created_at?: string
          entity_id?: string | null
          entity_type?: string | null
          event_type?: string
          id?: string
          message?: string
          metadata?: Json | null
        }
        Relationships: []
      }
      app_settings: {
        Row: {
          key: string
          updated_at: string
          value: NonNullable<Json>
        }
        ComputedFields: never
        Insert: {
          key: string
          updated_at?: string
          value: NonNullable<Json>
        }
        Update: {
          key?: string
          updated_at?: string
          value?: NonNullable<Json>
        }
        Relationships: []
      }
      ar_aging: {
        Row: {
          amount_due: number
          bucket: string
          collection_status: string | null
          customer_email: string | null
          customer_id: string
          customer_name: string
          days_past_due: number
          due_date: string
          id: string
          invoice_number: string
          last_contacted_at: string | null
          synced_at: string
        }
        ComputedFields: never
        Insert: {
          amount_due: number
          bucket: string
          collection_status?: string | null
          customer_email?: string | null
          customer_id: string
          customer_name: string
          days_past_due?: number
          due_date: string
          id?: string
          invoice_number: string
          last_contacted_at?: string | null
          synced_at?: string
        }
        Update: {
          amount_due?: number
          bucket?: string
          collection_status?: string | null
          customer_email?: string | null
          customer_id?: string
          customer_name?: string
          days_past_due?: number
          due_date?: string
          id?: string
          invoice_number?: string
          last_contacted_at?: string | null
          synced_at?: string
        }
        Relationships: []
      }
      archiver_actions: {
        Row: {
          action: string
          created_at: string
          detail: NonNullable<Json>
          from_team: string | null
          id: string
          message_id: string | null
          team_keys: string[]
          to_team: string | null
          user_id: string | null
          user_name: string
        }
        ComputedFields: never
        Insert: {
          action: string
          created_at?: string
          detail?: NonNullable<Json>
          from_team?: string | null
          id?: string
          message_id?: string | null
          team_keys?: string[]
          to_team?: string | null
          user_id?: string | null
          user_name?: string
        }
        Update: {
          action?: string
          created_at?: string
          detail?: NonNullable<Json>
          from_team?: string | null
          id?: string
          message_id?: string | null
          team_keys?: string[]
          to_team?: string | null
          user_id?: string | null
          user_name?: string
        }
        Relationships: [
          {
            foreignKeyName: "archiver_actions_message_id_fkey"
            columns: ["message_id"]
            isOneToOne: false
            referencedRelation: "archiver_messages"
            referencedColumns: ["id"]
          },
        ]
      }
      archiver_content_rules: {
        Row: {
          created_at: string
          created_by: string | null
          created_by_name: string
          enabled: boolean
          hits: number
          id: string
          last_hit_at: string | null
          match: string
          note: string
          phrase: string
          scope: string
          source: string
          team_key: string
          weight: number
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string | null
          created_by_name?: string
          enabled?: boolean
          hits?: number
          id: string
          last_hit_at?: string | null
          match?: string
          note?: string
          phrase: string
          scope?: string
          source?: string
          team_key: string
          weight?: number
        }
        Update: {
          created_at?: string
          created_by?: string | null
          created_by_name?: string
          enabled?: boolean
          hits?: number
          id?: string
          last_hit_at?: string | null
          match?: string
          note?: string
          phrase?: string
          scope?: string
          source?: string
          team_key?: string
          weight?: number
        }
        Relationships: [
          {
            foreignKeyName: "archiver_content_rules_team_key_fkey"
            columns: ["team_key"]
            isOneToOne: false
            referencedRelation: "archiver_teams"
            referencedColumns: ["key"]
          },
        ]
      }
      archiver_decisions: {
        Row: {
          also_team_keys: string[]
          ambiguity: string
          confidence: number
          decided_at: string
          destination: string
          engine_version: string
          evidence: string
          id: string
          message_id: string
          mode: string
          route_source: string
          rule_id: string
          stem: string
          team_key: string
        }
        ComputedFields: never
        Insert: {
          also_team_keys?: string[]
          ambiguity?: string
          confidence: number
          decided_at?: string
          destination?: string
          engine_version: string
          evidence?: string
          id?: string
          message_id: string
          mode: string
          route_source?: string
          rule_id?: string
          stem: string
          team_key: string
        }
        Update: {
          also_team_keys?: string[]
          ambiguity?: string
          confidence?: number
          decided_at?: string
          destination?: string
          engine_version?: string
          evidence?: string
          id?: string
          message_id?: string
          mode?: string
          route_source?: string
          rule_id?: string
          stem?: string
          team_key?: string
        }
        Relationships: [
          {
            foreignKeyName: "archiver_decisions_message_id_fkey"
            columns: ["message_id"]
            isOneToOne: false
            referencedRelation: "archiver_messages"
            referencedColumns: ["id"]
          },
        ]
      }
      archiver_filings: {
        Row: {
          bridge_job_id: string | null
          bytes: number | null
          completed_at: string | null
          created_at: string
          error: string | null
          file_name: string
          id: string
          idempotency_key: string
          kind: string
          message_id: string
          rel_path: string
          sha256: string | null
          status: string
          team_key: string
          written_path: string | null
        }
        ComputedFields: never
        Insert: {
          bridge_job_id?: string | null
          bytes?: number | null
          completed_at?: string | null
          created_at?: string
          error?: string | null
          file_name: string
          id?: string
          idempotency_key: string
          kind: string
          message_id: string
          rel_path: string
          sha256?: string | null
          status?: string
          team_key: string
          written_path?: string | null
        }
        Update: {
          bridge_job_id?: string | null
          bytes?: number | null
          completed_at?: string | null
          created_at?: string
          error?: string | null
          file_name?: string
          id?: string
          idempotency_key?: string
          kind?: string
          message_id?: string
          rel_path?: string
          sha256?: string | null
          status?: string
          team_key?: string
          written_path?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "archiver_filings_bridge_job_id_fkey"
            columns: ["bridge_job_id"]
            isOneToOne: false
            referencedRelation: "p21_bridge_jobs"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "archiver_filings_message_id_fkey"
            columns: ["message_id"]
            isOneToOne: false
            referencedRelation: "archiver_messages"
            referencedColumns: ["id"]
          },
        ]
      }
      archiver_internal_routes: {
        Row: {
          address: string
          created_at: string
          created_by: string | null
          created_by_name: string
          enabled: boolean
          note: string
          source: string
          team_key: string
        }
        ComputedFields: never
        Insert: {
          address: string
          created_at?: string
          created_by?: string | null
          created_by_name?: string
          enabled?: boolean
          note?: string
          source?: string
          team_key: string
        }
        Update: {
          address?: string
          created_at?: string
          created_by?: string | null
          created_by_name?: string
          enabled?: boolean
          note?: string
          source?: string
          team_key?: string
        }
        Relationships: [
          {
            foreignKeyName: "archiver_internal_routes_team_key_fkey"
            columns: ["team_key"]
            isOneToOne: false
            referencedRelation: "archiver_teams"
            referencedColumns: ["key"]
          },
        ]
      }
      archiver_learned: {
        Row: {
          bucket: string
          count: number
          first_at: string
          key: string
          last_at: string
          root: string
          run: string
          source: string
          team_key: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          bucket: string
          count?: number
          first_at?: string
          key: string
          last_at?: string
          root?: string
          run?: string
          source: string
          team_key: string
          updated_at?: string
        }
        Update: {
          bucket?: string
          count?: number
          first_at?: string
          key?: string
          last_at?: string
          root?: string
          run?: string
          source?: string
          team_key?: string
          updated_at?: string
        }
        Relationships: []
      }
      archiver_ledger: {
        Row: {
          destination: string
          entry_id: string
          filed_at: string
          host: string
          imported_at: string
          key: string
          source: string
          stem: string
          user_name: string
        }
        ComputedFields: never
        Insert: {
          destination?: string
          entry_id?: string
          filed_at?: string
          host?: string
          imported_at?: string
          key: string
          source: string
          stem?: string
          user_name?: string
        }
        Update: {
          destination?: string
          entry_id?: string
          filed_at?: string
          host?: string
          imported_at?: string
          key?: string
          source?: string
          stem?: string
          user_name?: string
        }
        Relationships: []
      }
      archiver_mailboxes: {
        Row: {
          client_state: string | null
          created_at: string
          delta_link: string | null
          enabled: boolean
          folder_id: string | null
          folder_path: string
          id: string
          last_error: string | null
          last_sweep_at: string | null
          mailbox: string
          start_at: string | null
          subscription_expires_at: string | null
          subscription_id: string | null
        }
        ComputedFields: never
        Insert: {
          client_state?: string | null
          created_at?: string
          delta_link?: string | null
          enabled?: boolean
          folder_id?: string | null
          folder_path: string
          id?: string
          last_error?: string | null
          last_sweep_at?: string | null
          mailbox: string
          start_at?: string | null
          subscription_expires_at?: string | null
          subscription_id?: string | null
        }
        Update: {
          client_state?: string | null
          created_at?: string
          delta_link?: string | null
          enabled?: boolean
          folder_id?: string | null
          folder_path?: string
          id?: string
          last_error?: string | null
          last_sweep_at?: string | null
          mailbox?: string
          start_at?: string | null
          subscription_expires_at?: string | null
          subscription_id?: string | null
        }
        Relationships: []
      }
      archiver_messages: {
        Row: {
          also_team_keys: string[]
          ambiguity: string | null
          attachment_names: string[]
          body_text: string
          confidence: number | null
          created_at: string
          desktop_team_key: string | null
          evidence: string | null
          excluded_reason: string | null
          graph_id: string | null
          human_team_key: string | null
          id: string
          internet_message_id: string | null
          is_verification: boolean
          ledger_key: string
          mailbox_id: string | null
          mode: string
          outlook_marked_at: string | null
          received_at: string
          received_local: string
          route_source: string | null
          rule_id: string | null
          sender_address: string
          sender_name: string
          size_bytes: number | null
          status: string
          stem: string | null
          storage_path: string | null
          subject: string
          team_key: string | null
          updated_at: string
          web_link: string | null
        }
        ComputedFields: never
        Insert: {
          also_team_keys?: string[]
          ambiguity?: string | null
          attachment_names?: string[]
          body_text?: string
          confidence?: number | null
          created_at?: string
          desktop_team_key?: string | null
          evidence?: string | null
          excluded_reason?: string | null
          graph_id?: string | null
          human_team_key?: string | null
          id?: string
          internet_message_id?: string | null
          is_verification?: boolean
          ledger_key: string
          mailbox_id?: string | null
          mode?: string
          outlook_marked_at?: string | null
          received_at: string
          received_local: string
          route_source?: string | null
          rule_id?: string | null
          sender_address?: string
          sender_name?: string
          size_bytes?: number | null
          status?: string
          stem?: string | null
          storage_path?: string | null
          subject?: string
          team_key?: string | null
          updated_at?: string
          web_link?: string | null
        }
        Update: {
          also_team_keys?: string[]
          ambiguity?: string | null
          attachment_names?: string[]
          body_text?: string
          confidence?: number | null
          created_at?: string
          desktop_team_key?: string | null
          evidence?: string | null
          excluded_reason?: string | null
          graph_id?: string | null
          human_team_key?: string | null
          id?: string
          internet_message_id?: string | null
          is_verification?: boolean
          ledger_key?: string
          mailbox_id?: string | null
          mode?: string
          outlook_marked_at?: string | null
          received_at?: string
          received_local?: string
          route_source?: string | null
          rule_id?: string | null
          sender_address?: string
          sender_name?: string
          size_bytes?: number | null
          status?: string
          stem?: string | null
          storage_path?: string | null
          subject?: string
          team_key?: string | null
          updated_at?: string
          web_link?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "archiver_messages_mailbox_id_fkey"
            columns: ["mailbox_id"]
            isOneToOne: false
            referencedRelation: "archiver_mailboxes"
            referencedColumns: ["id"]
          },
        ]
      }
      archiver_multi_routes: {
        Row: {
          created_at: string
          created_by: string | null
          created_by_name: string
          enabled: boolean
          hits: number
          id: string
          kind: string
          match: string
          note: string
          scope: string
          source: string
          team_keys: string[]
          value: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string | null
          created_by_name?: string
          enabled?: boolean
          hits?: number
          id: string
          kind: string
          match?: string
          note?: string
          scope?: string
          source?: string
          team_keys: string[]
          value: string
        }
        Update: {
          created_at?: string
          created_by?: string | null
          created_by_name?: string
          enabled?: boolean
          hits?: number
          id?: string
          kind?: string
          match?: string
          note?: string
          scope?: string
          source?: string
          team_keys?: string[]
          value?: string
        }
        Relationships: []
      }
      archiver_notes: {
        Row: {
          by_name: string
          created_at: string
          done: boolean
          done_at: string | null
          ledger_key: string
          message_id: string | null
          needs_reply: boolean
          note: string
          received: string
          sender: string
          subject: string
          team_key: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          by_name?: string
          created_at?: string
          done?: boolean
          done_at?: string | null
          ledger_key: string
          message_id?: string | null
          needs_reply?: boolean
          note?: string
          received?: string
          sender?: string
          subject?: string
          team_key?: string
          updated_at?: string
        }
        Update: {
          by_name?: string
          created_at?: string
          done?: boolean
          done_at?: string | null
          ledger_key?: string
          message_id?: string | null
          needs_reply?: boolean
          note?: string
          received?: string
          sender?: string
          subject?: string
          team_key?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "archiver_notes_message_id_fkey"
            columns: ["message_id"]
            isOneToOne: false
            referencedRelation: "archiver_messages"
            referencedColumns: ["id"]
          },
        ]
      }
      archiver_runs: {
        Row: {
          counts: NonNullable<Json>
          ended_at: string | null
          error: string | null
          id: string
          mailbox_id: string | null
          mode: string
          started_at: string
          status: string
          trigger: string
        }
        ComputedFields: never
        Insert: {
          counts?: NonNullable<Json>
          ended_at?: string | null
          error?: string | null
          id?: string
          mailbox_id?: string | null
          mode: string
          started_at?: string
          status?: string
          trigger: string
        }
        Update: {
          counts?: NonNullable<Json>
          ended_at?: string | null
          error?: string | null
          id?: string
          mailbox_id?: string | null
          mode?: string
          started_at?: string
          status?: string
          trigger?: string
        }
        Relationships: [
          {
            foreignKeyName: "archiver_runs_mailbox_id_fkey"
            columns: ["mailbox_id"]
            isOneToOne: false
            referencedRelation: "archiver_mailboxes"
            referencedColumns: ["id"]
          },
        ]
      }
      archiver_teams: {
        Row: {
          active: boolean
          display_name: string
          folder_path: string
          key: string
          keywords: string[]
          kind: string
          sender_domains: string[]
          sort_order: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          display_name: string
          folder_path: string
          key: string
          keywords?: string[]
          kind?: string
          sender_domains?: string[]
          sort_order?: number
          updated_at?: string
        }
        Update: {
          active?: boolean
          display_name?: string
          folder_path?: string
          key?: string
          keywords?: string[]
          kind?: string
          sender_domains?: string[]
          sort_order?: number
          updated_at?: string
        }
        Relationships: []
      }
      backup_spiff_checks_q3_kim1235: {
        Row: {
          amount: number | null
          approved_at: string | null
          approved_by: string | null
          below_minimum: boolean | null
          created_at: string | null
          customer_id: string | null
          id: string | null
          line_count: number | null
          payee: string | null
          program_id: string | null
          run_id: string | null
          status: string | null
          updated_at: string | null
        }
        ComputedFields: never
        Insert: {
          amount?: number | null
          approved_at?: string | null
          approved_by?: string | null
          below_minimum?: boolean | null
          created_at?: string | null
          customer_id?: string | null
          id?: string | null
          line_count?: number | null
          payee?: string | null
          program_id?: string | null
          run_id?: string | null
          status?: string | null
          updated_at?: string | null
        }
        Update: {
          amount?: number | null
          approved_at?: string | null
          approved_by?: string | null
          below_minimum?: boolean | null
          created_at?: string | null
          customer_id?: string | null
          id?: string | null
          line_count?: number | null
          payee?: string | null
          program_id?: string | null
          run_id?: string | null
          status?: string | null
          updated_at?: string | null
        }
        Relationships: []
      }
      backup_spiff_checks_q3_rebuild1411: {
        Row: {
          amount: number | null
          approved_at: string | null
          approved_by: string | null
          below_minimum: boolean | null
          created_at: string | null
          customer_id: string | null
          id: string | null
          line_count: number | null
          payee: string | null
          program_id: string | null
          run_id: string | null
          status: string | null
          updated_at: string | null
        }
        ComputedFields: never
        Insert: {
          amount?: number | null
          approved_at?: string | null
          approved_by?: string | null
          below_minimum?: boolean | null
          created_at?: string | null
          customer_id?: string | null
          id?: string | null
          line_count?: number | null
          payee?: string | null
          program_id?: string | null
          run_id?: string | null
          status?: string | null
          updated_at?: string | null
        }
        Update: {
          amount?: number | null
          approved_at?: string | null
          approved_by?: string | null
          below_minimum?: boolean | null
          created_at?: string | null
          customer_id?: string | null
          id?: string | null
          line_count?: number | null
          payee?: string | null
          program_id?: string | null
          run_id?: string | null
          status?: string | null
          updated_at?: string | null
        }
        Relationships: []
      }
      backup_spiff_run_lines_q3_kim1235: {
        Row: {
          created_at: string | null
          customer_id: string | null
          exclusion_reason: string | null
          extended_price: number | null
          first_invoice_date: string | null
          flags: Json | null
          id: string | null
          included: boolean | null
          invoice_date: string | null
          item_desc: string | null
          item_id: string | null
          last_invoice_date: string | null
          order_date: string | null
          order_no: string | null
          po_no: string | null
          product_group_id: string | null
          program_id: string | null
          qty_ordered: number | null
          rep_parse_confidence: string | null
          run_id: string | null
          spiff_amount: number | null
          unit_price: number | null
          writing_rep: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string | null
          customer_id?: string | null
          exclusion_reason?: string | null
          extended_price?: number | null
          first_invoice_date?: string | null
          flags?: Json | null
          id?: string | null
          included?: boolean | null
          invoice_date?: string | null
          item_desc?: string | null
          item_id?: string | null
          last_invoice_date?: string | null
          order_date?: string | null
          order_no?: string | null
          po_no?: string | null
          product_group_id?: string | null
          program_id?: string | null
          qty_ordered?: number | null
          rep_parse_confidence?: string | null
          run_id?: string | null
          spiff_amount?: number | null
          unit_price?: number | null
          writing_rep?: string | null
        }
        Update: {
          created_at?: string | null
          customer_id?: string | null
          exclusion_reason?: string | null
          extended_price?: number | null
          first_invoice_date?: string | null
          flags?: Json | null
          id?: string | null
          included?: boolean | null
          invoice_date?: string | null
          item_desc?: string | null
          item_id?: string | null
          last_invoice_date?: string | null
          order_date?: string | null
          order_no?: string | null
          po_no?: string | null
          product_group_id?: string | null
          program_id?: string | null
          qty_ordered?: number | null
          rep_parse_confidence?: string | null
          run_id?: string | null
          spiff_amount?: number | null
          unit_price?: number | null
          writing_rep?: string | null
        }
        Relationships: []
      }
      backup_spiff_run_lines_q3_ratefix: {
        Row: {
          created_at: string | null
          customer_id: string | null
          exclusion_reason: string | null
          extended_price: number | null
          first_invoice_date: string | null
          flags: Json | null
          id: string | null
          included: boolean | null
          invoice_date: string | null
          item_desc: string | null
          item_id: string | null
          last_invoice_date: string | null
          order_date: string | null
          order_no: string | null
          po_no: string | null
          product_group_id: string | null
          program_id: string | null
          qty_ordered: number | null
          rep_parse_confidence: string | null
          run_id: string | null
          spiff_amount: number | null
          unit_price: number | null
          writing_rep: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string | null
          customer_id?: string | null
          exclusion_reason?: string | null
          extended_price?: number | null
          first_invoice_date?: string | null
          flags?: Json | null
          id?: string | null
          included?: boolean | null
          invoice_date?: string | null
          item_desc?: string | null
          item_id?: string | null
          last_invoice_date?: string | null
          order_date?: string | null
          order_no?: string | null
          po_no?: string | null
          product_group_id?: string | null
          program_id?: string | null
          qty_ordered?: number | null
          rep_parse_confidence?: string | null
          run_id?: string | null
          spiff_amount?: number | null
          unit_price?: number | null
          writing_rep?: string | null
        }
        Update: {
          created_at?: string | null
          customer_id?: string | null
          exclusion_reason?: string | null
          extended_price?: number | null
          first_invoice_date?: string | null
          flags?: Json | null
          id?: string | null
          included?: boolean | null
          invoice_date?: string | null
          item_desc?: string | null
          item_id?: string | null
          last_invoice_date?: string | null
          order_date?: string | null
          order_no?: string | null
          po_no?: string | null
          product_group_id?: string | null
          program_id?: string | null
          qty_ordered?: number | null
          rep_parse_confidence?: string | null
          run_id?: string | null
          spiff_amount?: number | null
          unit_price?: number | null
          writing_rep?: string | null
        }
        Relationships: []
      }
      branch_manager_invites: {
        Row: {
          attempt_count: number
          claim_expires_at: string | null
          claimed_at: string | null
          created_at: string
          created_by: string
          created_user_id: string | null
          display_name: string | null
          email_normalized: string
          first_claimed_at: string | null
          id: string
          last_error: string | null
          provider_message_id: string | null
          request_key: string | null
          resend_key: string | null
          send_started_at: string | null
          sent_at: string | null
          status: string
          updated_at: string
          user_id: string | null
          warehouse: string
        }
        ComputedFields: never
        Insert: {
          attempt_count?: number
          claim_expires_at?: string | null
          claimed_at?: string | null
          created_at?: string
          created_by: string
          created_user_id?: string | null
          display_name?: string | null
          email_normalized: string
          first_claimed_at?: string | null
          id?: string
          last_error?: string | null
          provider_message_id?: string | null
          request_key?: string | null
          resend_key?: string | null
          send_started_at?: string | null
          sent_at?: string | null
          status?: string
          updated_at?: string
          user_id?: string | null
          warehouse: string
        }
        Update: {
          attempt_count?: number
          claim_expires_at?: string | null
          claimed_at?: string | null
          created_at?: string
          created_by?: string
          created_user_id?: string | null
          display_name?: string | null
          email_normalized?: string
          first_claimed_at?: string | null
          id?: string
          last_error?: string | null
          provider_message_id?: string | null
          request_key?: string | null
          resend_key?: string | null
          send_started_at?: string | null
          sent_at?: string | null
          status?: string
          updated_at?: string
          user_id?: string | null
          warehouse?: string
        }
        Relationships: []
      }
      branch_manager_warehouses: {
        Row: {
          active: boolean
          invite_id: string
          updated_at: string
          user_id: string
          warehouse: string
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          invite_id: string
          updated_at?: string
          user_id: string
          warehouse: string
        }
        Update: {
          active?: boolean
          invite_id?: string
          updated_at?: string
          user_id?: string
          warehouse?: string
        }
        Relationships: [
          {
            foreignKeyName: "branch_manager_warehouses_invite_id_fkey"
            columns: ["invite_id"]
            isOneToOne: false
            referencedRelation: "branch_manager_invites"
            referencedColumns: ["id"]
          },
        ]
      }
      capacity_alert_log: {
        Row: {
          alert_id: string | null
          dry_run: boolean
          evaluated_at: string
          fired: boolean
          id: string
          reason: string
          route_code: string | null
          route_id: string | null
          rule_id: string | null
          streak_days: number | null
          values: NonNullable<Json>
        }
        ComputedFields: never
        Insert: {
          alert_id?: string | null
          dry_run?: boolean
          evaluated_at?: string
          fired?: boolean
          id?: string
          reason: string
          route_code?: string | null
          route_id?: string | null
          rule_id?: string | null
          streak_days?: number | null
          values?: NonNullable<Json>
        }
        Update: {
          alert_id?: string | null
          dry_run?: boolean
          evaluated_at?: string
          fired?: boolean
          id?: string
          reason?: string
          route_code?: string | null
          route_id?: string | null
          rule_id?: string | null
          streak_days?: number | null
          values?: NonNullable<Json>
        }
        Relationships: [
          {
            foreignKeyName: "capacity_alert_log_rule_id_fkey"
            columns: ["rule_id"]
            isOneToOne: false
            referencedRelation: "capacity_alert_rules"
            referencedColumns: ["id"]
          },
        ]
      }
      capacity_alert_prefs: {
        Row: {
          email_override: string | null
          max_per_week: number
          notes: string | null
          opted_in: boolean
          rep_code: string
          updated_at: string
          updated_by: string | null
        }
        ComputedFields: never
        Insert: {
          email_override?: string | null
          max_per_week?: number
          notes?: string | null
          opted_in?: boolean
          rep_code: string
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          email_override?: string | null
          max_per_week?: number
          notes?: string | null
          opted_in?: boolean
          rep_code?: string
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: []
      }
      capacity_alert_rules: {
        Row: {
          active: boolean
          channels: string[]
          consecutive_days: number
          cooldown_days: number
          created_at: string
          created_by: string | null
          id: string
          lookback_days: number
          manager_digest: boolean
          name: string
          owner_label: string | null
          owner_user_id: string | null
          route_codes: string[]
          scope: string
          threshold_pct: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          channels?: string[]
          consecutive_days?: number
          cooldown_days?: number
          created_at?: string
          created_by?: string | null
          id?: string
          lookback_days?: number
          manager_digest?: boolean
          name: string
          owner_label?: string | null
          owner_user_id?: string | null
          route_codes?: string[]
          scope?: string
          threshold_pct?: number
          updated_at?: string
        }
        Update: {
          active?: boolean
          channels?: string[]
          consecutive_days?: number
          cooldown_days?: number
          created_at?: string
          created_by?: string | null
          id?: string
          lookback_days?: number
          manager_digest?: boolean
          name?: string
          owner_label?: string | null
          owner_user_id?: string | null
          route_codes?: string[]
          scope?: string
          threshold_pct?: number
          updated_at?: string
        }
        Relationships: []
      }
      capacity_alerts: {
        Row: {
          acknowledged_at: string | null
          acknowledged_by: string | null
          avg_month: number | null
          avg_quarter: number | null
          avg_utilization_in_streak: number | null
          avg_year: number | null
          created_at: string
          delivery: NonNullable<Json>
          fired_at: string
          id: string
          rep_codes: string[]
          resolved_at: string | null
          route_code: string
          route_id: string | null
          route_name: string | null
          rule_id: string | null
          status: string
          streak_days: number
          streak_from: string | null
          streak_to: string | null
          threshold_pct: number
        }
        ComputedFields: never
        Insert: {
          acknowledged_at?: string | null
          acknowledged_by?: string | null
          avg_month?: number | null
          avg_quarter?: number | null
          avg_utilization_in_streak?: number | null
          avg_year?: number | null
          created_at?: string
          delivery?: NonNullable<Json>
          fired_at?: string
          id?: string
          rep_codes?: string[]
          resolved_at?: string | null
          route_code: string
          route_id?: string | null
          route_name?: string | null
          rule_id?: string | null
          status?: string
          streak_days: number
          streak_from?: string | null
          streak_to?: string | null
          threshold_pct: number
        }
        Update: {
          acknowledged_at?: string | null
          acknowledged_by?: string | null
          avg_month?: number | null
          avg_quarter?: number | null
          avg_utilization_in_streak?: number | null
          avg_year?: number | null
          created_at?: string
          delivery?: NonNullable<Json>
          fired_at?: string
          id?: string
          rep_codes?: string[]
          resolved_at?: string | null
          route_code?: string
          route_id?: string | null
          route_name?: string | null
          rule_id?: string | null
          status?: string
          streak_days?: number
          streak_from?: string | null
          streak_to?: string | null
          threshold_pct?: number
        }
        Relationships: [
          {
            foreignKeyName: "capacity_alerts_route_id_fkey"
            columns: ["route_id"]
            isOneToOne: false
            referencedRelation: "truck_capacity_routes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "capacity_alerts_rule_id_fkey"
            columns: ["rule_id"]
            isOneToOne: false
            referencedRelation: "capacity_alert_rules"
            referencedColumns: ["id"]
          },
        ]
      }
      catalog_items: {
        Row: {
          catalog_id: string
          created_at: string
          description: string | null
          id: string
          list_price: number | null
          mfg: string | null
          page: number | null
          raw: string | null
          sku: string
        }
        ComputedFields: never
        Insert: {
          catalog_id: string
          created_at?: string
          description?: string | null
          id?: string
          list_price?: number | null
          mfg?: string | null
          page?: number | null
          raw?: string | null
          sku: string
        }
        Update: {
          catalog_id?: string
          created_at?: string
          description?: string | null
          id?: string
          list_price?: number | null
          mfg?: string | null
          page?: number | null
          raw?: string | null
          sku?: string
        }
        Relationships: [
          {
            foreignKeyName: "catalog_items_catalog_id_fkey"
            columns: ["catalog_id"]
            isOneToOne: false
            referencedRelation: "catalogs"
            referencedColumns: ["id"]
          },
        ]
      }
      catalogs: {
        Row: {
          created_at: string
          file_path: string
          id: string
          kind: string
          name: string
          pages: number | null
          parse_error: string | null
          parse_status: string
          parsed_at: string | null
          published_date: string | null
          size_bytes: number | null
          sku_count: number
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          file_path: string
          id?: string
          kind?: string
          name: string
          pages?: number | null
          parse_error?: string | null
          parse_status?: string
          parsed_at?: string | null
          published_date?: string | null
          size_bytes?: number | null
          sku_count?: number
        }
        Update: {
          created_at?: string
          file_path?: string
          id?: string
          kind?: string
          name?: string
          pages?: number | null
          parse_error?: string | null
          parse_status?: string
          parsed_at?: string | null
          published_date?: string | null
          size_bytes?: number | null
          sku_count?: number
        }
        Relationships: []
      }
      chat_conversations: {
        Row: {
          created_at: string
          id: string
          title: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          title?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          title?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      chat_messages: {
        Row: {
          content: string
          conversation_id: string
          created_at: string
          id: string
          model: string | null
          role: string
          tokens_in: number | null
          tokens_out: number | null
          tool_calls: NonNullable<Json>
        }
        ComputedFields: never
        Insert: {
          content?: string
          conversation_id: string
          created_at?: string
          id?: string
          model?: string | null
          role: string
          tokens_in?: number | null
          tokens_out?: number | null
          tool_calls?: NonNullable<Json>
        }
        Update: {
          content?: string
          conversation_id?: string
          created_at?: string
          id?: string
          model?: string | null
          role?: string
          tokens_in?: number | null
          tokens_out?: number | null
          tool_calls?: NonNullable<Json>
        }
        Relationships: [
          {
            foreignKeyName: "chat_messages_conversation_id_fkey"
            columns: ["conversation_id"]
            isOneToOne: false
            referencedRelation: "chat_conversations"
            referencedColumns: ["id"]
          },
        ]
      }
      collection_emails: {
        Row: {
          ar_aging_id: string
          automated: boolean
          content: string
          id: string
          sent_at: string
          sent_by: string | null
          status: string
        }
        ComputedFields: never
        Insert: {
          ar_aging_id: string
          automated?: boolean
          content: string
          id?: string
          sent_at?: string
          sent_by?: string | null
          status?: string
        }
        Update: {
          ar_aging_id?: string
          automated?: boolean
          content?: string
          id?: string
          sent_at?: string
          sent_by?: string | null
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "collection_emails_ar_aging_id_fkey"
            columns: ["ar_aging_id"]
            isOneToOne: false
            referencedRelation: "ar_aging"
            referencedColumns: ["id"]
          },
        ]
      }
      customer_price_levels: {
        Row: {
          created_at: string
          customer_id: string
          customer_name: string | null
          last_seen_at: string
          observed_count: number
          price_level: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          customer_id: string
          customer_name?: string | null
          last_seen_at?: string
          observed_count?: number
          price_level: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          customer_id?: string
          customer_name?: string | null
          last_seen_at?: string
          observed_count?: number
          price_level?: string
          updated_at?: string
        }
        Relationships: []
      }
      damage_reports: {
        Row: {
          created_at: string
          damage_type: string | null
          dealer_id: string | null
          driver_name: string | null
          id: string
          installer_id: string | null
          order_id: string | null
          p21_order_id: string | null
          photos: NonNullable<Json>
          resolution: string | null
          route_code: string | null
          samsara_document_id: string | null
          severity: string
          stage: string
          status: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          damage_type?: string | null
          dealer_id?: string | null
          driver_name?: string | null
          id?: string
          installer_id?: string | null
          order_id?: string | null
          p21_order_id?: string | null
          photos?: NonNullable<Json>
          resolution?: string | null
          route_code?: string | null
          samsara_document_id?: string | null
          severity?: string
          stage?: string
          status?: string
        }
        Update: {
          created_at?: string
          damage_type?: string | null
          dealer_id?: string | null
          driver_name?: string | null
          id?: string
          installer_id?: string | null
          order_id?: string | null
          p21_order_id?: string | null
          photos?: NonNullable<Json>
          resolution?: string | null
          route_code?: string | null
          samsara_document_id?: string | null
          severity?: string
          stage?: string
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "damage_reports_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "orders"
            referencedColumns: ["id"]
          },
        ]
      }
      design_quote_lines: {
        Row: {
          created_at: string
          description: string | null
          id: string
          line_no: number | null
          list_price: number | null
          options: NonNullable<Json>
          part_number: string | null
          quantity: number | null
          quote_id: string
          room: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          description?: string | null
          id?: string
          line_no?: number | null
          list_price?: number | null
          options?: NonNullable<Json>
          part_number?: string | null
          quantity?: number | null
          quote_id: string
          room?: string | null
        }
        Update: {
          created_at?: string
          description?: string | null
          id?: string
          line_no?: number | null
          list_price?: number | null
          options?: NonNullable<Json>
          part_number?: string | null
          quantity?: number | null
          quote_id?: string
          room?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "design_quote_lines_quote_id_fkey"
            columns: ["quote_id"]
            isOneToOne: false
            referencedRelation: "design_quotes"
            referencedColumns: ["id"]
          },
        ]
      }
      design_quotes: {
        Row: {
          created_at: string
          id: string
          imported_by: string | null
          line_count: number | null
          quote_name: string
          room_count: number | null
          sif_date: string | null
          source_file: string | null
          total_list: number | null
          total_sell: number | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          imported_by?: string | null
          line_count?: number | null
          quote_name: string
          room_count?: number | null
          sif_date?: string | null
          source_file?: string | null
          total_list?: number | null
          total_sell?: number | null
        }
        Update: {
          created_at?: string
          id?: string
          imported_by?: string | null
          line_count?: number | null
          quote_name?: string
          room_count?: number | null
          sif_date?: string | null
          source_file?: string | null
          total_list?: number | null
          total_sell?: number | null
        }
        Relationships: []
      }
      dispatch_driver_map: {
        Row: {
          confirmed: boolean
          created_at: string
          driver_name_raw: string | null
          id: string
          route_id: string
          samsara_driver_id: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          confirmed?: boolean
          created_at?: string
          driver_name_raw?: string | null
          id?: string
          route_id: string
          samsara_driver_id?: string | null
          updated_at?: string
        }
        Update: {
          confirmed?: boolean
          created_at?: string
          driver_name_raw?: string | null
          id?: string
          route_id?: string
          samsara_driver_id?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "dispatch_driver_map_route_id_fkey"
            columns: ["route_id"]
            isOneToOne: true
            referencedRelation: "truck_capacity_routes"
            referencedColumns: ["id"]
          },
        ]
      }
      dispatch_run_exceptions: {
        Row: {
          created_at: string
          created_by: string | null
          id: string
          kind: string
          note: string | null
          p21_code: string
          reason: string
          run_date: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string | null
          id?: string
          kind: string
          note?: string | null
          p21_code: string
          reason: string
          run_date: string
        }
        Update: {
          created_at?: string
          created_by?: string | null
          id?: string
          kind?: string
          note?: string | null
          p21_code?: string
          reason?: string
          run_date?: string
        }
        Relationships: []
      }
      dispatch_runs: {
        Row: {
          bridge_job_id: string | null
          created_at: string
          cutoff_at: string | null
          error: string | null
          est_cube_ft: number | null
          est_pallets: number | null
          est_weight_lbs: number | null
          id: string
          last_reconciled_at: string | null
          lock_at: string | null
          orders_total: number | null
          pushed_at: string | null
          pushed_by: string | null
          pushed_payload: Json | null
          route_code: string | null
          route_id: string | null
          run_date: string
          run_seq: number
          samsara_external_id: string | null
          samsara_route_id: string | null
          status: string
          stops_held: number | null
          stops_total: number | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          bridge_job_id?: string | null
          created_at?: string
          cutoff_at?: string | null
          error?: string | null
          est_cube_ft?: number | null
          est_pallets?: number | null
          est_weight_lbs?: number | null
          id?: string
          last_reconciled_at?: string | null
          lock_at?: string | null
          orders_total?: number | null
          pushed_at?: string | null
          pushed_by?: string | null
          pushed_payload?: Json | null
          route_code?: string | null
          route_id?: string | null
          run_date: string
          run_seq?: number
          samsara_external_id?: string | null
          samsara_route_id?: string | null
          status?: string
          stops_held?: number | null
          stops_total?: number | null
          updated_at?: string
        }
        Update: {
          bridge_job_id?: string | null
          created_at?: string
          cutoff_at?: string | null
          error?: string | null
          est_cube_ft?: number | null
          est_pallets?: number | null
          est_weight_lbs?: number | null
          id?: string
          last_reconciled_at?: string | null
          lock_at?: string | null
          orders_total?: number | null
          pushed_at?: string | null
          pushed_by?: string | null
          pushed_payload?: Json | null
          route_code?: string | null
          route_id?: string | null
          run_date?: string
          run_seq?: number
          samsara_external_id?: string | null
          samsara_route_id?: string | null
          status?: string
          stops_held?: number | null
          stops_total?: number | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "dispatch_runs_route_id_fkey"
            columns: ["route_id"]
            isOneToOne: false
            referencedRelation: "truck_capacity_routes"
            referencedColumns: ["id"]
          },
        ]
      }
      dispatch_stops: {
        Row: {
          created_at: string
          customer_id: string | null
          customer_name: string | null
          dispatch_run_id: string
          est_cube_ft: number | null
          est_pallets: number | null
          est_weight_lbs: number | null
          hold: boolean
          hold_reason: string | null
          id: string
          order_no: string | null
          p21_ship_to_id: string | null
          pick_ticket_no: string | null
          position: number
          run_day: string | null
          samsara_address_id: string | null
          samsara_stop_id: string | null
          scheduled_arrival: string | null
          state: string | null
          stop_notes: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          customer_id?: string | null
          customer_name?: string | null
          dispatch_run_id: string
          est_cube_ft?: number | null
          est_pallets?: number | null
          est_weight_lbs?: number | null
          hold?: boolean
          hold_reason?: string | null
          id?: string
          order_no?: string | null
          p21_ship_to_id?: string | null
          pick_ticket_no?: string | null
          position?: number
          run_day?: string | null
          samsara_address_id?: string | null
          samsara_stop_id?: string | null
          scheduled_arrival?: string | null
          state?: string | null
          stop_notes?: string | null
          updated_at?: string
        }
        Update: {
          created_at?: string
          customer_id?: string | null
          customer_name?: string | null
          dispatch_run_id?: string
          est_cube_ft?: number | null
          est_pallets?: number | null
          est_weight_lbs?: number | null
          hold?: boolean
          hold_reason?: string | null
          id?: string
          order_no?: string | null
          p21_ship_to_id?: string | null
          pick_ticket_no?: string | null
          position?: number
          run_day?: string | null
          samsara_address_id?: string | null
          samsara_stop_id?: string | null
          scheduled_arrival?: string | null
          state?: string | null
          stop_notes?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "dispatch_stops_dispatch_run_id_fkey"
            columns: ["dispatch_run_id"]
            isOneToOne: false
            referencedRelation: "dispatch_runs"
            referencedColumns: ["id"]
          },
        ]
      }
      driver_pay_rates: {
        Row: {
          created_at: string
          driver_id: string
          driver_name: string | null
          effective_date: string
          hourly_rate: number
          id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          driver_id: string
          driver_name?: string | null
          effective_date?: string
          hourly_rate: number
          id?: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          driver_id?: string
          driver_name?: string | null
          effective_date?: string
          hourly_rate?: number
          id?: string
          updated_at?: string
        }
        Relationships: []
      }
      driver_time_week_overrides: {
        Row: {
          created_at: string
          driver_id: string
          id: string
          notes: string | null
          paycom_hours: number | null
          updated_at: string
          updated_by: string | null
          warehouse_actual: Json | null
          warehouse_actual_history: NonNullable<Json>
          week_start: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          driver_id: string
          id?: string
          notes?: string | null
          paycom_hours?: number | null
          updated_at?: string
          updated_by?: string | null
          warehouse_actual?: Json | null
          warehouse_actual_history?: NonNullable<Json>
          week_start: string
        }
        Update: {
          created_at?: string
          driver_id?: string
          id?: string
          notes?: string | null
          paycom_hours?: number | null
          updated_at?: string
          updated_by?: string | null
          warehouse_actual?: Json | null
          warehouse_actual_history?: NonNullable<Json>
          week_start?: string
        }
        Relationships: []
      }
      driver_warehouse_events: {
        Row: {
          address_id: string | null
          address_name: string | null
          created_at: string
          driver_id: string
          driver_name: string | null
          duration_min: number
          end_ts: string
          event_date: string
          hub: string | null
          id: string
          location_source: string
          needs_review: boolean
          notes: string | null
          reviewed_at: string | null
          reviewed_by: string | null
          run_id: string | null
          start_ts: string
          status: string
          statuses: string[]
          superseded_at: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          address_id?: string | null
          address_name?: string | null
          created_at?: string
          driver_id: string
          driver_name?: string | null
          duration_min: number
          end_ts: string
          event_date: string
          hub?: string | null
          id?: string
          location_source?: string
          needs_review?: boolean
          notes?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          run_id?: string | null
          start_ts: string
          status?: string
          statuses?: string[]
          superseded_at?: string | null
          updated_at?: string
        }
        Update: {
          address_id?: string | null
          address_name?: string | null
          created_at?: string
          driver_id?: string
          driver_name?: string | null
          duration_min?: number
          end_ts?: string
          event_date?: string
          hub?: string | null
          id?: string
          location_source?: string
          needs_review?: boolean
          notes?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          run_id?: string | null
          start_ts?: string
          status?: string
          statuses?: string[]
          superseded_at?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "driver_warehouse_events_run_id_fkey"
            columns: ["run_id"]
            isOneToOne: false
            referencedRelation: "driver_warehouse_runs"
            referencedColumns: ["id"]
          },
        ]
      }
      driver_warehouse_runs: {
        Row: {
          completed_at: string | null
          created_at: string
          cursor: NonNullable<Json>
          days_fetched: number
          drivers_scanned: number
          drivers_total: number | null
          error: string | null
          events_found: number
          heartbeat_at: string | null
          id: string
          last_step: Json | null
          lease_until: string | null
          phase: string | null
          refresh_hos: boolean
          requested_week_start: string | null
          started_at: string
          status: string
          step_log: NonNullable<Json>
          steps: number
          triggered_by: string | null
          updated_at: string
          week_end: string
          week_start: string
          window_end: string | null
          window_start: string | null
        }
        ComputedFields: never
        Insert: {
          completed_at?: string | null
          created_at?: string
          cursor?: NonNullable<Json>
          days_fetched?: number
          drivers_scanned?: number
          drivers_total?: number | null
          error?: string | null
          events_found?: number
          heartbeat_at?: string | null
          id?: string
          last_step?: Json | null
          lease_until?: string | null
          phase?: string | null
          refresh_hos?: boolean
          requested_week_start?: string | null
          started_at?: string
          status?: string
          step_log?: NonNullable<Json>
          steps?: number
          triggered_by?: string | null
          updated_at?: string
          week_end: string
          week_start: string
          window_end?: string | null
          window_start?: string | null
        }
        Update: {
          completed_at?: string | null
          created_at?: string
          cursor?: NonNullable<Json>
          days_fetched?: number
          drivers_scanned?: number
          drivers_total?: number | null
          error?: string | null
          events_found?: number
          heartbeat_at?: string | null
          id?: string
          last_step?: Json | null
          lease_until?: string | null
          phase?: string | null
          refresh_hos?: boolean
          requested_week_start?: string | null
          started_at?: string
          status?: string
          step_log?: NonNullable<Json>
          steps?: number
          triggered_by?: string | null
          updated_at?: string
          week_end?: string
          week_start?: string
          window_end?: string | null
          window_start?: string | null
        }
        Relationships: []
      }
      e2g_inventory_snapshot: {
        Row: {
          birm: number | null
          dallas: number | null
          e2g_price: number | null
          id: string
          item_desc: string | null
          item_id: string
          net_weight: number | null
          next_due_date: string | null
          next_due_in_2: string | null
          next_due_in_display: string | null
          ocala: number | null
          synced_at: string
          today: string | null
          total: number | null
          weight: number | null
        }
        ComputedFields: never
        Insert: {
          birm?: number | null
          dallas?: number | null
          e2g_price?: number | null
          id?: string
          item_desc?: string | null
          item_id: string
          net_weight?: number | null
          next_due_date?: string | null
          next_due_in_2?: string | null
          next_due_in_display?: string | null
          ocala?: number | null
          synced_at?: string
          today?: string | null
          total?: number | null
          weight?: number | null
        }
        Update: {
          birm?: number | null
          dallas?: number | null
          e2g_price?: number | null
          id?: string
          item_desc?: string | null
          item_id?: string
          net_weight?: number | null
          next_due_date?: string | null
          next_due_in_2?: string | null
          next_due_in_display?: string | null
          ocala?: number | null
          synced_at?: string
          today?: string | null
          total?: number | null
          weight?: number | null
        }
        Relationships: []
      }
      fleet_loads: {
        Row: {
          capacity_pct: number | null
          created_at: string
          departure_date: string | null
          driver_name: string | null
          id: string
          orders: NonNullable<Json>
          route_code: string
          status: string
          total_cubic_ft: number | null
          total_weight: number | null
          truck_id: string | null
        }
        ComputedFields: never
        Insert: {
          capacity_pct?: number | null
          created_at?: string
          departure_date?: string | null
          driver_name?: string | null
          id?: string
          orders?: NonNullable<Json>
          route_code: string
          status?: string
          total_cubic_ft?: number | null
          total_weight?: number | null
          truck_id?: string | null
        }
        Update: {
          capacity_pct?: number | null
          created_at?: string
          departure_date?: string | null
          driver_name?: string | null
          id?: string
          orders?: NonNullable<Json>
          route_code?: string
          status?: string
          total_cubic_ft?: number | null
          total_weight?: number | null
          truck_id?: string | null
        }
        Relationships: []
      }
      fleet_routes: {
        Row: {
          created_at: string
          delivery_day: string | null
          destination_city: string
          driver_name: string | null
          group_label: string | null
          hub: string
          id: string
          raw_row: NonNullable<Json>
          route_code: string | null
          schedule_notes: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          delivery_day?: string | null
          destination_city: string
          driver_name?: string | null
          group_label?: string | null
          hub: string
          id?: string
          raw_row?: NonNullable<Json>
          route_code?: string | null
          schedule_notes?: string | null
          updated_at?: string
        }
        Update: {
          created_at?: string
          delivery_day?: string | null
          destination_city?: string
          driver_name?: string | null
          group_label?: string | null
          hub?: string
          id?: string
          raw_row?: NonNullable<Json>
          route_code?: string | null
          schedule_notes?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      inbound_emails: {
        Row: {
          ai_extracted: NonNullable<Json>
          ai_flags: NonNullable<Json>
          ai_summary: string | null
          attachments: NonNullable<Json>
          body_html: string | null
          body_text: string | null
          change_type: string | null
          classification: string
          confidence: number | null
          created_record_id: string | null
          created_record_type: string | null
          error: string | null
          from_addr: string
          from_name: string | null
          headers: NonNullable<Json>
          id: string
          is_internal: boolean
          message_id: string | null
          processed_at: string | null
          raw_payload: Json | null
          received_at: string
          referenced_order_id: string | null
          reviewed_at: string | null
          reviewed_by: string | null
          status: string
          subject: string | null
          to_addr: string | null
        }
        ComputedFields: never
        Insert: {
          ai_extracted?: NonNullable<Json>
          ai_flags?: NonNullable<Json>
          ai_summary?: string | null
          attachments?: NonNullable<Json>
          body_html?: string | null
          body_text?: string | null
          change_type?: string | null
          classification?: string
          confidence?: number | null
          created_record_id?: string | null
          created_record_type?: string | null
          error?: string | null
          from_addr: string
          from_name?: string | null
          headers?: NonNullable<Json>
          id?: string
          is_internal?: boolean
          message_id?: string | null
          processed_at?: string | null
          raw_payload?: Json | null
          received_at?: string
          referenced_order_id?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          status?: string
          subject?: string | null
          to_addr?: string | null
        }
        Update: {
          ai_extracted?: NonNullable<Json>
          ai_flags?: NonNullable<Json>
          ai_summary?: string | null
          attachments?: NonNullable<Json>
          body_html?: string | null
          body_text?: string | null
          change_type?: string | null
          classification?: string
          confidence?: number | null
          created_record_id?: string | null
          created_record_type?: string | null
          error?: string | null
          from_addr?: string
          from_name?: string | null
          headers?: NonNullable<Json>
          id?: string
          is_internal?: boolean
          message_id?: string | null
          processed_at?: string | null
          raw_payload?: Json | null
          received_at?: string
          referenced_order_id?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          status?: string
          subject?: string | null
          to_addr?: string | null
        }
        Relationships: []
      }
      inventory_snapshots: {
        Row: {
          birm_qty: number | null
          created_at: string
          dallas_qty: number | null
          e2g_price: number | null
          id: string
          is_kit: boolean | null
          item_desc: string | null
          item_id: string
          net_weight: number | null
          next_due_in: string | null
          next_due_in_2: string | null
          ocala_qty: number | null
          snapshot_date: string
          source: string
          total_qty: number | null
          weight: number | null
        }
        ComputedFields: never
        Insert: {
          birm_qty?: number | null
          created_at?: string
          dallas_qty?: number | null
          e2g_price?: number | null
          id?: string
          is_kit?: boolean | null
          item_desc?: string | null
          item_id: string
          net_weight?: number | null
          next_due_in?: string | null
          next_due_in_2?: string | null
          ocala_qty?: number | null
          snapshot_date?: string
          source?: string
          total_qty?: number | null
          weight?: number | null
        }
        Update: {
          birm_qty?: number | null
          created_at?: string
          dallas_qty?: number | null
          e2g_price?: number | null
          id?: string
          is_kit?: boolean | null
          item_desc?: string | null
          item_id?: string
          net_weight?: number | null
          next_due_in?: string | null
          next_due_in_2?: string | null
          ocala_qty?: number | null
          snapshot_date?: string
          source?: string
          total_qty?: number | null
          weight?: number | null
        }
        Relationships: []
      }
      order_acknowledgements: {
        Row: {
          content: string
          created_at: string
          id: string
          order_id: string
          sent_at: string | null
          sent_by: string | null
          sent_to: string | null
        }
        ComputedFields: never
        Insert: {
          content: string
          created_at?: string
          id?: string
          order_id: string
          sent_at?: string | null
          sent_by?: string | null
          sent_to?: string | null
        }
        Update: {
          content?: string
          created_at?: string
          id?: string
          order_id?: string
          sent_at?: string | null
          sent_by?: string | null
          sent_to?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "order_acknowledgements_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "orders"
            referencedColumns: ["id"]
          },
        ]
      }
      order_change_requests: {
        Row: {
          change_type: string
          created_at: string
          id: string
          inbound_email_id: string | null
          notes: string | null
          order_id: string | null
          p21_order_id: string | null
          payload: NonNullable<Json>
          resolved_at: string | null
          resolved_by: string | null
          status: string
        }
        ComputedFields: never
        Insert: {
          change_type: string
          created_at?: string
          id?: string
          inbound_email_id?: string | null
          notes?: string | null
          order_id?: string | null
          p21_order_id?: string | null
          payload?: NonNullable<Json>
          resolved_at?: string | null
          resolved_by?: string | null
          status?: string
        }
        Update: {
          change_type?: string
          created_at?: string
          id?: string
          inbound_email_id?: string | null
          notes?: string | null
          order_id?: string | null
          p21_order_id?: string | null
          payload?: NonNullable<Json>
          resolved_at?: string | null
          resolved_by?: string | null
          status?: string
        }
        Relationships: []
      }
      orders: {
        Row: {
          ai_confidence: number | null
          ai_flags: NonNullable<Json>
          bill_to: Json | null
          created_at: string
          customer_id: string | null
          customer_name: string
          id: string
          line_items: NonNullable<Json>
          p21_order_id: string | null
          p21_submitted_at: string | null
          po_number: string | null
          raw_input: string | null
          reviewed_at: string | null
          reviewed_by: string | null
          ship_to: Json | null
          source: string
          status: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          ai_confidence?: number | null
          ai_flags?: NonNullable<Json>
          bill_to?: Json | null
          created_at?: string
          customer_id?: string | null
          customer_name: string
          id?: string
          line_items?: NonNullable<Json>
          p21_order_id?: string | null
          p21_submitted_at?: string | null
          po_number?: string | null
          raw_input?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          ship_to?: Json | null
          source?: string
          status?: string
          updated_at?: string
        }
        Update: {
          ai_confidence?: number | null
          ai_flags?: NonNullable<Json>
          bill_to?: Json | null
          created_at?: string
          customer_id?: string | null
          customer_name?: string
          id?: string
          line_items?: NonNullable<Json>
          p21_order_id?: string | null
          p21_submitted_at?: string | null
          po_number?: string | null
          raw_input?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          ship_to?: Json | null
          source?: string
          status?: string
          updated_at?: string
        }
        Relationships: []
      }
      p21_bridge_agents: {
        Row: {
          created_at: string
          id: string
          ip: string | null
          last_seen_at: string | null
          name: string
          version: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          ip?: string | null
          last_seen_at?: string | null
          name: string
          version?: string | null
        }
        Update: {
          created_at?: string
          id?: string
          ip?: string | null
          last_seen_at?: string | null
          name?: string
          version?: string | null
        }
        Relationships: []
      }
      p21_bridge_jobs: {
        Row: {
          agent_id: string | null
          claimed_at: string | null
          completed_at: string | null
          created_at: string
          created_by: string | null
          error: string | null
          id: string
          kind: string
          payload: NonNullable<Json>
          result: Json | null
          status: string
        }
        ComputedFields: never
        Insert: {
          agent_id?: string | null
          claimed_at?: string | null
          completed_at?: string | null
          created_at?: string
          created_by?: string | null
          error?: string | null
          id?: string
          kind: string
          payload?: NonNullable<Json>
          result?: Json | null
          status?: string
        }
        Update: {
          agent_id?: string | null
          claimed_at?: string | null
          completed_at?: string | null
          created_at?: string
          created_by?: string | null
          error?: string | null
          id?: string
          kind?: string
          payload?: NonNullable<Json>
          result?: Json | null
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "p21_bridge_jobs_agent_id_fkey"
            columns: ["agent_id"]
            isOneToOne: false
            referencedRelation: "p21_bridge_agents"
            referencedColumns: ["id"]
          },
        ]
      }
      price_list: {
        Row: {
          cat_number: string | null
          category: string | null
          created_at: string
          dealer_cost: number | null
          description: string | null
          effective_date: string | null
          er_cost: number | null
          id: string
          item: string
          item_short: string | null
          list_price: number | null
          mfg: string | null
          price_l1: number | null
          price_l2: number | null
          price_l3: number | null
          price_l4: number | null
          price_l5: number | null
          price_showroom: number | null
          source: string | null
          updated_at: string
          weight: number | null
        }
        ComputedFields: never
        Insert: {
          cat_number?: string | null
          category?: string | null
          created_at?: string
          dealer_cost?: number | null
          description?: string | null
          effective_date?: string | null
          er_cost?: number | null
          id?: string
          item: string
          item_short?: string | null
          list_price?: number | null
          mfg?: string | null
          price_l1?: number | null
          price_l2?: number | null
          price_l3?: number | null
          price_l4?: number | null
          price_l5?: number | null
          price_showroom?: number | null
          source?: string | null
          updated_at?: string
          weight?: number | null
        }
        Update: {
          cat_number?: string | null
          category?: string | null
          created_at?: string
          dealer_cost?: number | null
          description?: string | null
          effective_date?: string | null
          er_cost?: number | null
          id?: string
          item?: string
          item_short?: string | null
          list_price?: number | null
          mfg?: string | null
          price_l1?: number | null
          price_l2?: number | null
          price_l3?: number | null
          price_l4?: number | null
          price_l5?: number | null
          price_showroom?: number | null
          source?: string | null
          updated_at?: string
          weight?: number | null
        }
        Relationships: []
      }
      pricer_publications: {
        Row: {
          error: string | null
          filters: NonNullable<Json>
          generated_at: string
          generated_by: string | null
          id: string
          name: string
          orientation: string
          pdf_path: string | null
          portrait_level: string | null
          row_count: number
          status: string
        }
        ComputedFields: never
        Insert: {
          error?: string | null
          filters?: NonNullable<Json>
          generated_at?: string
          generated_by?: string | null
          id?: string
          name: string
          orientation: string
          pdf_path?: string | null
          portrait_level?: string | null
          row_count?: number
          status?: string
        }
        Update: {
          error?: string | null
          filters?: NonNullable<Json>
          generated_at?: string
          generated_by?: string | null
          id?: string
          name?: string
          orientation?: string
          pdf_path?: string | null
          portrait_level?: string | null
          row_count?: number
          status?: string
        }
        Relationships: []
      }
      profiles: {
        Row: {
          avatar_url: string | null
          created_at: string
          display_name: string | null
          email: string | null
          id: string
          sales_rep_code: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          avatar_url?: string | null
          created_at?: string
          display_name?: string | null
          email?: string | null
          id: string
          sales_rep_code?: string | null
          updated_at?: string
        }
        Update: {
          avatar_url?: string | null
          created_at?: string
          display_name?: string | null
          email?: string | null
          id?: string
          sales_rep_code?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      quote_requests: {
        Row: {
          assigned_to: string | null
          created_at: string
          customer_id: string | null
          customer_name: string | null
          id: string
          inbound_email_id: string | null
          line_items: NonNullable<Json>
          notes: string | null
          resolved_at: string | null
          status: string
          subject: string | null
        }
        ComputedFields: never
        Insert: {
          assigned_to?: string | null
          created_at?: string
          customer_id?: string | null
          customer_name?: string | null
          id?: string
          inbound_email_id?: string | null
          line_items?: NonNullable<Json>
          notes?: string | null
          resolved_at?: string | null
          status?: string
          subject?: string | null
        }
        Update: {
          assigned_to?: string | null
          created_at?: string
          customer_id?: string | null
          customer_name?: string | null
          id?: string
          inbound_email_id?: string | null
          line_items?: NonNullable<Json>
          notes?: string | null
          resolved_at?: string | null
          status?: string
          subject?: string | null
        }
        Relationships: []
      }
      report_runs: {
        Row: {
          completed_at: string | null
          id: string
          notes: string | null
          output_url: string | null
          recipients_count: number | null
          schedule_id: string | null
          started_at: string
          status: string
        }
        ComputedFields: never
        Insert: {
          completed_at?: string | null
          id?: string
          notes?: string | null
          output_url?: string | null
          recipients_count?: number | null
          schedule_id?: string | null
          started_at?: string
          status?: string
        }
        Update: {
          completed_at?: string | null
          id?: string
          notes?: string | null
          output_url?: string | null
          recipients_count?: number | null
          schedule_id?: string | null
          started_at?: string
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "report_runs_schedule_id_fkey"
            columns: ["schedule_id"]
            isOneToOne: false
            referencedRelation: "report_schedules"
            referencedColumns: ["id"]
          },
        ]
      }
      report_schedules: {
        Row: {
          active: boolean
          audience_roles: NonNullable<Json>
          created_at: string
          date_range: string
          filters: NonNullable<Json>
          format: string
          id: string
          last_run_at: string | null
          last_status: string | null
          name: string
          recipients: NonNullable<Json>
          schedule_cron: string
          template: string | null
          type: string
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          audience_roles?: NonNullable<Json>
          created_at?: string
          date_range?: string
          filters?: NonNullable<Json>
          format?: string
          id?: string
          last_run_at?: string | null
          last_status?: string | null
          name: string
          recipients?: NonNullable<Json>
          schedule_cron: string
          template?: string | null
          type: string
        }
        Update: {
          active?: boolean
          audience_roles?: NonNullable<Json>
          created_at?: string
          date_range?: string
          filters?: NonNullable<Json>
          format?: string
          id?: string
          last_run_at?: string | null
          last_status?: string | null
          name?: string
          recipients?: NonNullable<Json>
          schedule_cron?: string
          template?: string | null
          type?: string
        }
        Relationships: []
      }
      rma_entity_monthly: {
        Row: {
          dimension_key: string
          dimension_label: string | null
          dimension_type: string
          id: string
          month: string
          reason_counts: NonNullable<Json>
          reason_values: NonNullable<Json>
          rma_count: number
          rma_qty: number
          rma_value: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          dimension_key: string
          dimension_label?: string | null
          dimension_type: string
          id?: string
          month: string
          reason_counts?: NonNullable<Json>
          reason_values?: NonNullable<Json>
          rma_count?: number
          rma_qty?: number
          rma_value?: number
          updated_at?: string
        }
        Update: {
          dimension_key?: string
          dimension_label?: string | null
          dimension_type?: string
          id?: string
          month?: string
          reason_counts?: NonNullable<Json>
          reason_values?: NonNullable<Json>
          rma_count?: number
          rma_qty?: number
          rma_value?: number
          updated_at?: string
        }
        Relationships: []
      }
      rma_requests: {
        Row: {
          created_at: string
          customer_id: string | null
          customer_name: string | null
          id: string
          inbound_email_id: string | null
          items: NonNullable<Json>
          notes: string | null
          original_invoice: string | null
          original_order_id: string | null
          reason: string | null
          resolved_at: string | null
          resolved_by: string | null
          status: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          customer_id?: string | null
          customer_name?: string | null
          id?: string
          inbound_email_id?: string | null
          items?: NonNullable<Json>
          notes?: string | null
          original_invoice?: string | null
          original_order_id?: string | null
          reason?: string | null
          resolved_at?: string | null
          resolved_by?: string | null
          status?: string
        }
        Update: {
          created_at?: string
          customer_id?: string | null
          customer_name?: string | null
          id?: string
          inbound_email_id?: string | null
          items?: NonNullable<Json>
          notes?: string | null
          original_invoice?: string | null
          original_order_id?: string | null
          reason?: string | null
          resolved_at?: string | null
          resolved_by?: string | null
          status?: string
        }
        Relationships: []
      }
      rma_snapshot_rows: {
        Row: {
          created_at: string
          customer_id: string | null
          customer_name: string | null
          driver_name: string | null
          id: string
          invoice_no: string | null
          item_desc: string | null
          item_id: string | null
          order_no: string | null
          picker_name: string | null
          qty: number | null
          raw: NonNullable<Json>
          reason_bucket: string
          reason_code: string | null
          reason_desc: string | null
          rma_date: string | null
          rma_no: string | null
          route_code: string | null
          snapshot_id: string
          value: number | null
          warehouse_id: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          customer_id?: string | null
          customer_name?: string | null
          driver_name?: string | null
          id?: string
          invoice_no?: string | null
          item_desc?: string | null
          item_id?: string | null
          order_no?: string | null
          picker_name?: string | null
          qty?: number | null
          raw?: NonNullable<Json>
          reason_bucket?: string
          reason_code?: string | null
          reason_desc?: string | null
          rma_date?: string | null
          rma_no?: string | null
          route_code?: string | null
          snapshot_id: string
          value?: number | null
          warehouse_id?: string | null
        }
        Update: {
          created_at?: string
          customer_id?: string | null
          customer_name?: string | null
          driver_name?: string | null
          id?: string
          invoice_no?: string | null
          item_desc?: string | null
          item_id?: string | null
          order_no?: string | null
          picker_name?: string | null
          qty?: number | null
          raw?: NonNullable<Json>
          reason_bucket?: string
          reason_code?: string | null
          reason_desc?: string | null
          rma_date?: string | null
          rma_no?: string | null
          route_code?: string | null
          snapshot_id?: string
          value?: number | null
          warehouse_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "rma_snapshot_rows_snapshot_id_fkey"
            columns: ["snapshot_id"]
            isOneToOne: false
            referencedRelation: "rma_snapshots"
            referencedColumns: ["id"]
          },
        ]
      }
      rma_snapshots: {
        Row: {
          completed_at: string | null
          error: string | null
          id: string
          notes: string | null
          rows_pulled: number
          rows_written: number
          sql_used: string | null
          started_at: string
          status: string
          triggered_by: string | null
        }
        ComputedFields: never
        Insert: {
          completed_at?: string | null
          error?: string | null
          id?: string
          notes?: string | null
          rows_pulled?: number
          rows_written?: number
          sql_used?: string | null
          started_at?: string
          status?: string
          triggered_by?: string | null
        }
        Update: {
          completed_at?: string | null
          error?: string | null
          id?: string
          notes?: string | null
          rows_pulled?: number
          rows_written?: number
          sql_used?: string | null
          started_at?: string
          status?: string
          triggered_by?: string | null
        }
        Relationships: []
      }
      route_cutoffs: {
        Row: {
          active: boolean
          created_at: string
          cutoff_dow: number
          cutoff_time: string
          driver_name: string | null
          id: string
          notes: string | null
          p21_code: string | null
          route_id: string
          run_days_label: string | null
          run_dows: number[]
          sort_order: number
          tz: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          created_at?: string
          cutoff_dow: number
          cutoff_time: string
          driver_name?: string | null
          id?: string
          notes?: string | null
          p21_code?: string | null
          route_id: string
          run_days_label?: string | null
          run_dows?: number[]
          sort_order?: number
          tz?: string
          updated_at?: string
        }
        Update: {
          active?: boolean
          created_at?: string
          cutoff_dow?: number
          cutoff_time?: string
          driver_name?: string | null
          id?: string
          notes?: string | null
          p21_code?: string | null
          route_id?: string
          run_days_label?: string | null
          run_dows?: number[]
          sort_order?: number
          tz?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "route_cutoffs_route_id_fkey"
            columns: ["route_id"]
            isOneToOne: false
            referencedRelation: "truck_capacity_routes"
            referencedColumns: ["id"]
          },
        ]
      }
      route_salespeople: {
        Row: {
          active: boolean
          created_at: string
          id: string
          rep_code: string
          rep_name: string | null
          route_code: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          created_at?: string
          id?: string
          rep_code: string
          rep_name?: string | null
          route_code: string
          updated_at?: string
        }
        Update: {
          active?: boolean
          created_at?: string
          id?: string
          rep_code?: string
          rep_name?: string | null
          route_code?: string
          updated_at?: string
        }
        Relationships: []
      }
      route_stop_sequences: {
        Row: {
          city_norm: string
          created_at: string
          delivery_dow_label: string | null
          id: string
          is_pickup: boolean
          notes: string | null
          position: number
          route_id: string
          state: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          city_norm: string
          created_at?: string
          delivery_dow_label?: string | null
          id?: string
          is_pickup?: boolean
          notes?: string | null
          position?: number
          route_id: string
          state?: string | null
          updated_at?: string
        }
        Update: {
          city_norm?: string
          created_at?: string
          delivery_dow_label?: string | null
          id?: string
          is_pickup?: boolean
          notes?: string | null
          position?: number
          route_id?: string
          state?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "route_stop_sequences_route_id_fkey"
            columns: ["route_id"]
            isOneToOne: false
            referencedRelation: "truck_capacity_routes"
            referencedColumns: ["id"]
          },
        ]
      }
      sales_cache: {
        Row: {
          cached_at: string
          data: NonNullable<Json>
          date_from: string
          date_to: string
          id: string
          period: string
          rep_code: string
        }
        ComputedFields: never
        Insert: {
          cached_at?: string
          data: NonNullable<Json>
          date_from: string
          date_to: string
          id?: string
          period: string
          rep_code: string
        }
        Update: {
          cached_at?: string
          data?: NonNullable<Json>
          date_from?: string
          date_to?: string
          id?: string
          period?: string
          rep_code?: string
        }
        Relationships: []
      }
      sales_recon_aug2026: {
        Row: {
          aug_profit: number | null
          aug_sales: number | null
          created_at: string
          cust_code: string | null
          customer_name: string | null
          id: string
          rep_code: string | null
          source: string | null
          ytd_2026: number | null
        }
        ComputedFields: never
        Insert: {
          aug_profit?: number | null
          aug_sales?: number | null
          created_at?: string
          cust_code?: string | null
          customer_name?: string | null
          id?: string
          rep_code?: string | null
          source?: string | null
          ytd_2026?: number | null
        }
        Update: {
          aug_profit?: number | null
          aug_sales?: number | null
          created_at?: string
          cust_code?: string | null
          customer_name?: string | null
          id?: string
          rep_code?: string | null
          source?: string | null
          ytd_2026?: number | null
        }
        Relationships: []
      }
      sales_rep_contacts: {
        Row: {
          cc_emails: string[]
          email: string | null
          notes: string | null
          rep_code: string
          rep_name: string | null
          send_enabled: boolean
          updated_at: string
          updated_by: string | null
        }
        ComputedFields: never
        Insert: {
          cc_emails?: string[]
          email?: string | null
          notes?: string | null
          rep_code: string
          rep_name?: string | null
          send_enabled?: boolean
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          cc_emails?: string[]
          email?: string | null
          notes?: string | null
          rep_code?: string
          rep_name?: string | null
          send_enabled?: boolean
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: []
      }
      sales_report_rows: {
        Row: {
          ann_current: number | null
          bg: string | null
          city: string | null
          created_at: string
          cust_code: string
          customer_id: string | null
          customer_name: string | null
          id: string
          keep_lvl_code: string | null
          keep_lvl_shortfall: number | null
          keep_lvl_threshold: number | null
          month_profit: number | null
          month_sales: number | null
          pct: number | null
          price_level: string | null
          rep_code: string
          rep_name: string | null
          run_id: string
          sales_rep_id: string | null
          ship_to_id: string | null
          state: string | null
          target_sales: number | null
          total_value: number | null
          y_current: number | null
          y2022: number | null
          y2023: number | null
          y2024: number | null
          y2025: number | null
        }
        ComputedFields: never
        Insert: {
          ann_current?: number | null
          bg?: string | null
          city?: string | null
          created_at?: string
          cust_code: string
          customer_id?: string | null
          customer_name?: string | null
          id?: string
          keep_lvl_code?: string | null
          keep_lvl_shortfall?: number | null
          keep_lvl_threshold?: number | null
          month_profit?: number | null
          month_sales?: number | null
          pct?: number | null
          price_level?: string | null
          rep_code: string
          rep_name?: string | null
          run_id: string
          sales_rep_id?: string | null
          ship_to_id?: string | null
          state?: string | null
          target_sales?: number | null
          total_value?: number | null
          y_current?: number | null
          y2022?: number | null
          y2023?: number | null
          y2024?: number | null
          y2025?: number | null
        }
        Update: {
          ann_current?: number | null
          bg?: string | null
          city?: string | null
          created_at?: string
          cust_code?: string
          customer_id?: string | null
          customer_name?: string | null
          id?: string
          keep_lvl_code?: string | null
          keep_lvl_shortfall?: number | null
          keep_lvl_threshold?: number | null
          month_profit?: number | null
          month_sales?: number | null
          pct?: number | null
          price_level?: string | null
          rep_code?: string
          rep_name?: string | null
          run_id?: string
          sales_rep_id?: string | null
          ship_to_id?: string | null
          state?: string | null
          target_sales?: number | null
          total_value?: number | null
          y_current?: number | null
          y2022?: number | null
          y2023?: number | null
          y2024?: number | null
          y2025?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "sales_report_rows_run_id_fkey"
            columns: ["run_id"]
            isOneToOne: false
            referencedRelation: "sales_report_runs"
            referencedColumns: ["id"]
          },
        ]
      }
      sales_report_runs: {
        Row: {
          error: string | null
          id: string
          period_month: number
          period_year: number
          rep_count: number
          rep_status: NonNullable<Json>
          run_at: string
          status: string
          triggered_by: string | null
        }
        ComputedFields: never
        Insert: {
          error?: string | null
          id?: string
          period_month: number
          period_year: number
          rep_count?: number
          rep_status?: NonNullable<Json>
          run_at?: string
          status?: string
          triggered_by?: string | null
        }
        Update: {
          error?: string | null
          id?: string
          period_month?: number
          period_year?: number
          rep_count?: number
          rep_status?: NonNullable<Json>
          run_at?: string
          status?: string
          triggered_by?: string | null
        }
        Relationships: []
      }
      sales_report_sends: {
        Row: {
          attachment_name: string | null
          cc_emails: string[]
          created_at: string
          id: string
          provider_message_id: string | null
          rep_code: string
          row_count: number | null
          run_id: string
          sent_by: string | null
          skip_reason: string | null
          status: string
          test_mode: boolean
          to_email: string | null
        }
        ComputedFields: never
        Insert: {
          attachment_name?: string | null
          cc_emails?: string[]
          created_at?: string
          id?: string
          provider_message_id?: string | null
          rep_code: string
          row_count?: number | null
          run_id: string
          sent_by?: string | null
          skip_reason?: string | null
          status: string
          test_mode?: boolean
          to_email?: string | null
        }
        Update: {
          attachment_name?: string | null
          cc_emails?: string[]
          created_at?: string
          id?: string
          provider_message_id?: string | null
          rep_code?: string
          row_count?: number | null
          run_id?: string
          sent_by?: string | null
          skip_reason?: string | null
          status?: string
          test_mode?: boolean
          to_email?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "sales_report_sends_run_id_fkey"
            columns: ["run_id"]
            isOneToOne: false
            referencedRelation: "sales_report_runs"
            referencedColumns: ["id"]
          },
        ]
      }
      sales_territories: {
        Row: {
          geometry: NonNullable<Json>
          id: string
          imported_at: string
          name: string
          raw_name: string
          rep_label: string
          source: string
          source_ref: string | null
        }
        ComputedFields: never
        Insert: {
          geometry: NonNullable<Json>
          id?: string
          imported_at?: string
          name: string
          raw_name: string
          rep_label: string
          source: string
          source_ref?: string | null
        }
        Update: {
          geometry?: NonNullable<Json>
          id?: string
          imported_at?: string
          name?: string
          raw_name?: string
          rep_label?: string
          source?: string
          source_ref?: string | null
        }
        Relationships: []
      }
      sales_territory_reference_pins: {
        Row: {
          account_name: string
          change: number | null
          folder: string
          id: string
          imported_at: string
          lat: number
          lon: number
          sales_2025: number | null
          sales_2026: number | null
          source: string
          source_ref: string
          territory_raw: string | null
        }
        ComputedFields: never
        Insert: {
          account_name: string
          change?: number | null
          folder: string
          id?: string
          imported_at?: string
          lat: number
          lon: number
          sales_2025?: number | null
          sales_2026?: number | null
          source: string
          source_ref: string
          territory_raw?: string | null
        }
        Update: {
          account_name?: string
          change?: number | null
          folder?: string
          id?: string
          imported_at?: string
          lat?: number
          lon?: number
          sales_2025?: number | null
          sales_2026?: number | null
          source?: string
          source_ref?: string
          territory_raw?: string | null
        }
        Relationships: []
      }
      samsara_address_map: {
        Row: {
          created_at: string
          customer_id: string | null
          customer_name: string | null
          id: string
          match_confidence: number | null
          match_method: string | null
          notes: string | null
          p21_ship_to_id: string
          raw_addr1: string | null
          raw_addr2: string | null
          raw_city: string | null
          raw_state: string | null
          raw_zip: string | null
          samsara_address_id: string | null
          updated_at: string
          verified: boolean
          verified_at: string | null
          verified_by: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          customer_id?: string | null
          customer_name?: string | null
          id?: string
          match_confidence?: number | null
          match_method?: string | null
          notes?: string | null
          p21_ship_to_id: string
          raw_addr1?: string | null
          raw_addr2?: string | null
          raw_city?: string | null
          raw_state?: string | null
          raw_zip?: string | null
          samsara_address_id?: string | null
          updated_at?: string
          verified?: boolean
          verified_at?: string | null
          verified_by?: string | null
        }
        Update: {
          created_at?: string
          customer_id?: string | null
          customer_name?: string | null
          id?: string
          match_confidence?: number | null
          match_method?: string | null
          notes?: string | null
          p21_ship_to_id?: string
          raw_addr1?: string | null
          raw_addr2?: string | null
          raw_city?: string | null
          raw_state?: string | null
          raw_zip?: string | null
          samsara_address_id?: string | null
          updated_at?: string
          verified?: boolean
          verified_at?: string | null
          verified_by?: string | null
        }
        Relationships: []
      }
      samsara_cache_days: {
        Row: {
          complete: boolean
          coverage: NonNullable<Json>
          created_at: string
          dataset: string
          day_date: string
          error: string | null
          fetched_at: string
          id: string
          row_count: number
          updated_at: string
          window_end: string
          window_start: string
        }
        ComputedFields: never
        Insert: {
          complete?: boolean
          coverage?: NonNullable<Json>
          created_at?: string
          dataset: string
          day_date: string
          error?: string | null
          fetched_at?: string
          id?: string
          row_count?: number
          updated_at?: string
          window_end: string
          window_start: string
        }
        Update: {
          complete?: boolean
          coverage?: NonNullable<Json>
          created_at?: string
          dataset?: string
          day_date?: string
          error?: string | null
          fetched_at?: string
          id?: string
          row_count?: number
          updated_at?: string
          window_end?: string
          window_start?: string
        }
        Relationships: []
      }
      samsara_cache_rows: {
        Row: {
          created_at: string
          dataset: string
          day_date: string
          day_id: string
          end_ts: string | null
          entity_id: string
          entity_kind: string
          id: string
          payload: NonNullable<Json>
          start_ts: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          dataset: string
          day_date: string
          day_id: string
          end_ts?: string | null
          entity_id: string
          entity_kind: string
          id?: string
          payload: NonNullable<Json>
          start_ts?: string | null
        }
        Update: {
          created_at?: string
          dataset?: string
          day_date?: string
          day_id?: string
          end_ts?: string | null
          entity_id?: string
          entity_kind?: string
          id?: string
          payload?: NonNullable<Json>
          start_ts?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "samsara_cache_rows_day_id_fkey"
            columns: ["day_id"]
            isOneToOne: false
            referencedRelation: "samsara_cache_days"
            referencedColumns: ["id"]
          },
        ]
      }
      sku_crossref: {
        Row: {
          competitor_sku: string
          confidence: number | null
          created_at: string
          id: string
          ndi_sku: string
          source: string
        }
        ComputedFields: never
        Insert: {
          competitor_sku: string
          confidence?: number | null
          created_at?: string
          id?: string
          ndi_sku: string
          source?: string
        }
        Update: {
          competitor_sku?: string
          confidence?: number | null
          created_at?: string
          id?: string
          ndi_sku?: string
          source?: string
        }
        Relationships: []
      }
      sku_family_image_overrides: {
        Row: {
          image_path: string
          item_short: string
          updated_at: string
          uploaded_by: string | null
        }
        ComputedFields: never
        Insert: {
          image_path: string
          item_short: string
          updated_at?: string
          uploaded_by?: string | null
        }
        Update: {
          image_path?: string
          item_short?: string
          updated_at?: string
          uploaded_by?: string | null
        }
        Relationships: []
      }
      sku_image_cache: {
        Row: {
          checked_at: string
          full_sku: string
          image_url: string
          status: string
        }
        ComputedFields: never
        Insert: {
          checked_at?: string
          full_sku: string
          image_url: string
          status?: string
        }
        Update: {
          checked_at?: string
          full_sku?: string
          image_url?: string
          status?: string
        }
        Relationships: []
      }
      spiff_automation: {
        Row: {
          day_of_month: number
          enabled: boolean
          id: string
          last_auto_error: string | null
          last_auto_quarter: string | null
          last_auto_run_at: string | null
          last_auto_status: string | null
          send_approvals: boolean
          send_hour: number
          timezone: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          day_of_month?: number
          enabled?: boolean
          id?: string
          last_auto_error?: string | null
          last_auto_quarter?: string | null
          last_auto_run_at?: string | null
          last_auto_status?: string | null
          send_approvals?: boolean
          send_hour?: number
          timezone?: string
          updated_at?: string
        }
        Update: {
          day_of_month?: number
          enabled?: boolean
          id?: string
          last_auto_error?: string | null
          last_auto_quarter?: string | null
          last_auto_run_at?: string | null
          last_auto_status?: string | null
          send_approvals?: boolean
          send_hour?: number
          timezone?: string
          updated_at?: string
        }
        Relationships: []
      }
      spiff_calculations: {
        Row: {
          approved_at: string | null
          approved_by: string | null
          created_at: string
          customer_id: string
          customer_name: string
          gross_sales: number
          id: string
          quarter: string
          sales_rep: string | null
          spiff_amount: number
          status: string
        }
        ComputedFields: never
        Insert: {
          approved_at?: string | null
          approved_by?: string | null
          created_at?: string
          customer_id: string
          customer_name: string
          gross_sales?: number
          id?: string
          quarter: string
          sales_rep?: string | null
          spiff_amount?: number
          status?: string
        }
        Update: {
          approved_at?: string | null
          approved_by?: string | null
          created_at?: string
          customer_id?: string
          customer_name?: string
          gross_sales?: number
          id?: string
          quarter?: string
          sales_rep?: string | null
          spiff_amount?: number
          status?: string
        }
        Relationships: []
      }
      spiff_checks: {
        Row: {
          amount: number
          approved_at: string | null
          approved_by: string | null
          below_minimum: boolean
          created_at: string
          customer_id: string
          id: string
          line_count: number
          payee: string
          program_id: string
          run_id: string
          status: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          amount?: number
          approved_at?: string | null
          approved_by?: string | null
          below_minimum?: boolean
          created_at?: string
          customer_id: string
          id?: string
          line_count?: number
          payee: string
          program_id: string
          run_id: string
          status?: string
          updated_at?: string
        }
        Update: {
          amount?: number
          approved_at?: string | null
          approved_by?: string | null
          below_minimum?: boolean
          created_at?: string
          customer_id?: string
          id?: string
          line_count?: number
          payee?: string
          program_id?: string
          run_id?: string
          status?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "spiff_checks_program_id_fkey"
            columns: ["program_id"]
            isOneToOne: false
            referencedRelation: "spiff_programs"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "spiff_checks_run_id_fkey"
            columns: ["run_id"]
            isOneToOne: false
            referencedRelation: "spiff_runs"
            referencedColumns: ["id"]
          },
        ]
      }
      spiff_contacts: {
        Row: {
          active: boolean
          created_at: string
          email: string
          id: string
          kind: string
          label: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          created_at?: string
          email: string
          id?: string
          kind: string
          label: string
          updated_at?: string
        }
        Update: {
          active?: boolean
          created_at?: string
          email?: string
          id?: string
          kind?: string
          label?: string
          updated_at?: string
        }
        Relationships: []
      }
      spiff_line_edits: {
        Row: {
          changed_at: string
          changed_by: string | null
          customer_id: string | null
          extended_price: number | null
          field: string
          id: string
          invoice_date: string | null
          item_id: string | null
          line_id: string | null
          line_key: string
          new_value: string | null
          old_value: string | null
          order_no: string | null
          qty_ordered: number | null
          run_id: string
          source: string
        }
        ComputedFields: never
        Insert: {
          changed_at?: string
          changed_by?: string | null
          customer_id?: string | null
          extended_price?: number | null
          field: string
          id?: string
          invoice_date?: string | null
          item_id?: string | null
          line_id?: string | null
          line_key: string
          new_value?: string | null
          old_value?: string | null
          order_no?: string | null
          qty_ordered?: number | null
          run_id: string
          source?: string
        }
        Update: {
          changed_at?: string
          changed_by?: string | null
          customer_id?: string | null
          extended_price?: number | null
          field?: string
          id?: string
          invoice_date?: string | null
          item_id?: string | null
          line_id?: string | null
          line_key?: string
          new_value?: string | null
          old_value?: string | null
          order_no?: string | null
          qty_ordered?: number | null
          run_id?: string
          source?: string
        }
        Relationships: []
      }
      spiff_programs: {
        Row: {
          active: boolean
          created_at: string
          customer_id: string
          customer_name: string
          exclude_special_orders: boolean
          id: string
          min_check_amount: number
          notes: string | null
          payee_name: string | null
          payout_mode: string
          product_scope: string
          rate: number
          rep_org: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          created_at?: string
          customer_id: string
          customer_name: string
          exclude_special_orders?: boolean
          id?: string
          min_check_amount?: number
          notes?: string | null
          payee_name?: string | null
          payout_mode: string
          product_scope?: string
          rate: number
          rep_org: string
          updated_at?: string
        }
        Update: {
          active?: boolean
          created_at?: string
          customer_id?: string
          customer_name?: string
          exclude_special_orders?: boolean
          id?: string
          min_check_amount?: number
          notes?: string | null
          payee_name?: string | null
          payout_mode?: string
          product_scope?: string
          rate?: number
          rep_org?: string
          updated_at?: string
        }
        Relationships: []
      }
      spiff_rules: {
        Row: {
          active: boolean
          created_at: string
          customer_id: string
          customer_name: string
          id: string
          notes: string | null
          rate_type: string
          rate_value: number
          sales_rep_split: boolean
          sku_filter: string | null
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          created_at?: string
          customer_id: string
          customer_name: string
          id?: string
          notes?: string | null
          rate_type?: string
          rate_value: number
          sales_rep_split?: boolean
          sku_filter?: string | null
        }
        Update: {
          active?: boolean
          created_at?: string
          customer_id?: string
          customer_name?: string
          id?: string
          notes?: string | null
          rate_type?: string
          rate_value?: number
          sales_rep_split?: boolean
          sku_filter?: string | null
        }
        Relationships: []
      }
      spiff_run_lines: {
        Row: {
          created_at: string
          customer_id: string
          exclusion_reason: string | null
          extended_price: number | null
          first_invoice_date: string | null
          flags: NonNullable<Json>
          id: string
          included: boolean
          invoice_date: string | null
          item_desc: string | null
          item_id: string | null
          last_invoice_date: string | null
          order_date: string | null
          order_no: string | null
          po_no: string | null
          product_group_id: string | null
          program_id: string
          qty_ordered: number | null
          rep_parse_confidence: string
          run_id: string
          spiff_amount: number
          unit_price: number | null
          writing_rep: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          customer_id: string
          exclusion_reason?: string | null
          extended_price?: number | null
          first_invoice_date?: string | null
          flags?: NonNullable<Json>
          id?: string
          included?: boolean
          invoice_date?: string | null
          item_desc?: string | null
          item_id?: string | null
          last_invoice_date?: string | null
          order_date?: string | null
          order_no?: string | null
          po_no?: string | null
          product_group_id?: string | null
          program_id: string
          qty_ordered?: number | null
          rep_parse_confidence?: string
          run_id: string
          spiff_amount?: number
          unit_price?: number | null
          writing_rep?: string | null
        }
        Update: {
          created_at?: string
          customer_id?: string
          exclusion_reason?: string | null
          extended_price?: number | null
          first_invoice_date?: string | null
          flags?: NonNullable<Json>
          id?: string
          included?: boolean
          invoice_date?: string | null
          item_desc?: string | null
          item_id?: string | null
          last_invoice_date?: string | null
          order_date?: string | null
          order_no?: string | null
          po_no?: string | null
          product_group_id?: string | null
          program_id?: string
          qty_ordered?: number | null
          rep_parse_confidence?: string
          run_id?: string
          spiff_amount?: number
          unit_price?: number | null
          writing_rep?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "spiff_run_lines_program_id_fkey"
            columns: ["program_id"]
            isOneToOne: false
            referencedRelation: "spiff_programs"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "spiff_run_lines_run_id_fkey"
            columns: ["run_id"]
            isOneToOne: false
            referencedRelation: "spiff_runs"
            referencedColumns: ["id"]
          },
        ]
      }
      spiff_runs: {
        Row: {
          created_at: string
          created_by: string | null
          date_from: string
          date_to: string
          id: string
          quarter_label: string
          status: string
          totals: NonNullable<Json>
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string | null
          date_from: string
          date_to: string
          id?: string
          quarter_label: string
          status?: string
          totals?: NonNullable<Json>
          updated_at?: string
        }
        Update: {
          created_at?: string
          created_by?: string | null
          date_from?: string
          date_to?: string
          id?: string
          quarter_label?: string
          status?: string
          totals?: NonNullable<Json>
          updated_at?: string
        }
        Relationships: []
      }
      sql_schedules: {
        Row: {
          action: string
          active: boolean
          bcc_recipients: string[]
          created_at: string
          created_by: string | null
          description: string | null
          email_subject: string | null
          id: string
          last_error: string | null
          last_row_count: number | null
          last_run_at: string | null
          last_status: string | null
          name: string
          next_run_at: string | null
          params: NonNullable<Json>
          recipients: NonNullable<Json>
          schedule_cron: string
          sql: string
          timezone: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          action?: string
          active?: boolean
          bcc_recipients?: string[]
          created_at?: string
          created_by?: string | null
          description?: string | null
          email_subject?: string | null
          id?: string
          last_error?: string | null
          last_row_count?: number | null
          last_run_at?: string | null
          last_status?: string | null
          name: string
          next_run_at?: string | null
          params?: NonNullable<Json>
          recipients?: NonNullable<Json>
          schedule_cron: string
          sql: string
          timezone?: string
          updated_at?: string
        }
        Update: {
          action?: string
          active?: boolean
          bcc_recipients?: string[]
          created_at?: string
          created_by?: string | null
          description?: string | null
          email_subject?: string | null
          id?: string
          last_error?: string | null
          last_row_count?: number | null
          last_run_at?: string | null
          last_status?: string | null
          name?: string
          next_run_at?: string | null
          params?: NonNullable<Json>
          recipients?: NonNullable<Json>
          schedule_cron?: string
          sql?: string
          timezone?: string
          updated_at?: string
        }
        Relationships: []
      }
      truck_capacity_forecast_log: {
        Row: {
          created_at: string
          forecast_date: string
          id: string
          made_on: string
          method: string
          model_version_id: string | null
          p21_guard_applied: boolean
          predicted: number
          route_id: string
          served: number | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          forecast_date: string
          id?: string
          made_on: string
          method: string
          model_version_id?: string | null
          p21_guard_applied?: boolean
          predicted: number
          route_id: string
          served?: number | null
        }
        Update: {
          created_at?: string
          forecast_date?: string
          id?: string
          made_on?: string
          method?: string
          model_version_id?: string | null
          p21_guard_applied?: boolean
          predicted?: number
          route_id?: string
          served?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "truck_capacity_forecast_log_model_version_id_fkey"
            columns: ["model_version_id"]
            isOneToOne: false
            referencedRelation: "truck_capacity_model_versions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "truck_capacity_forecast_log_route_id_fkey"
            columns: ["route_id"]
            isOneToOne: false
            referencedRelation: "truck_capacity_routes"
            referencedColumns: ["id"]
          },
        ]
      }
      truck_capacity_model_versions: {
        Row: {
          blend_w: number
          coefficients: NonNullable<Json>
          created_at: string
          created_by: string | null
          feature_names: NonNullable<Json>
          holdout_mae_baseline: number | null
          holdout_mae_blend: number | null
          holdout_mae_model: number | null
          horizon_days: number
          id: string
          lambda: number
          notes: string | null
          per_route_mae: Json | null
          per_route_residual_mad: Json | null
          promoted: boolean
          train_rows: number
          trained_at: string
          wape_baseline: number | null
          wape_blend: number | null
          wape_model: number | null
        }
        ComputedFields: never
        Insert: {
          blend_w: number
          coefficients: NonNullable<Json>
          created_at?: string
          created_by?: string | null
          feature_names: NonNullable<Json>
          holdout_mae_baseline?: number | null
          holdout_mae_blend?: number | null
          holdout_mae_model?: number | null
          horizon_days?: number
          id?: string
          lambda: number
          notes?: string | null
          per_route_mae?: Json | null
          per_route_residual_mad?: Json | null
          promoted?: boolean
          train_rows: number
          trained_at?: string
          wape_baseline?: number | null
          wape_blend?: number | null
          wape_model?: number | null
        }
        Update: {
          blend_w?: number
          coefficients?: NonNullable<Json>
          created_at?: string
          created_by?: string | null
          feature_names?: NonNullable<Json>
          holdout_mae_baseline?: number | null
          holdout_mae_blend?: number | null
          holdout_mae_model?: number | null
          horizon_days?: number
          id?: string
          lambda?: number
          notes?: string | null
          per_route_mae?: Json | null
          per_route_residual_mad?: Json | null
          promoted?: boolean
          train_rows?: number
          trained_at?: string
          wape_baseline?: number | null
          wape_blend?: number | null
          wape_model?: number | null
        }
        Relationships: []
      }
      truck_capacity_p21_demand: {
        Row: {
          est_pallets: number | null
          id: string
          order_count: number | null
          projected_capacity_frac: number | null
          route_id: string
          ship_date: string
          snapshot_at: string
          total_cube_ft: number | null
          total_weight_lbs: number | null
        }
        ComputedFields: never
        Insert: {
          est_pallets?: number | null
          id?: string
          order_count?: number | null
          projected_capacity_frac?: number | null
          route_id: string
          ship_date: string
          snapshot_at?: string
          total_cube_ft?: number | null
          total_weight_lbs?: number | null
        }
        Update: {
          est_pallets?: number | null
          id?: string
          order_count?: number | null
          projected_capacity_frac?: number | null
          route_id?: string
          ship_date?: string
          snapshot_at?: string
          total_cube_ft?: number | null
          total_weight_lbs?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "truck_capacity_p21_demand_route_id_fkey"
            columns: ["route_id"]
            isOneToOne: false
            referencedRelation: "truck_capacity_routes"
            referencedColumns: ["id"]
          },
        ]
      }
      truck_capacity_routes: {
        Row: {
          active: boolean
          code: string
          created_at: string
          cube_full_truck_ft3: number | null
          cutoff_time: string | null
          has_vendor_pickup: boolean
          hub: string
          id: string
          name: string
          p21_cities: string[] | null
          p21_route_code: string | null
          p21_states: string[] | null
          pallets_full_truck: number | null
          ship_to_zip_prefixes: string[] | null
          sort_order: number
          truck_type: string | null
          typical_dow: number[] | null
          updated_at: string
          weight_full_truck_lbs: number | null
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          code: string
          created_at?: string
          cube_full_truck_ft3?: number | null
          cutoff_time?: string | null
          has_vendor_pickup?: boolean
          hub: string
          id?: string
          name: string
          p21_cities?: string[] | null
          p21_route_code?: string | null
          p21_states?: string[] | null
          pallets_full_truck?: number | null
          ship_to_zip_prefixes?: string[] | null
          sort_order?: number
          truck_type?: string | null
          typical_dow?: number[] | null
          updated_at?: string
          weight_full_truck_lbs?: number | null
        }
        Update: {
          active?: boolean
          code?: string
          created_at?: string
          cube_full_truck_ft3?: number | null
          cutoff_time?: string | null
          has_vendor_pickup?: boolean
          hub?: string
          id?: string
          name?: string
          p21_cities?: string[] | null
          p21_route_code?: string | null
          p21_states?: string[] | null
          pallets_full_truck?: number | null
          ship_to_zip_prefixes?: string[] | null
          sort_order?: number
          truck_type?: string | null
          typical_dow?: number[] | null
          updated_at?: string
          weight_full_truck_lbs?: number | null
        }
        Relationships: []
      }
      truck_capacity_runs: {
        Row: {
          capacity_frac: number | null
          created_at: string
          driver: string | null
          entered_by: string | null
          id: string
          missing_from_sheet: boolean
          notes: string | null
          pallet_count: number | null
          prior_values: Json | null
          returned_pallets: number | null
          route_id: string
          run_date: string
          run_seq: number
          source: string
          updated_at: string
          vendor_pickup_frac: number | null
        }
        ComputedFields: never
        Insert: {
          capacity_frac?: number | null
          created_at?: string
          driver?: string | null
          entered_by?: string | null
          id?: string
          missing_from_sheet?: boolean
          notes?: string | null
          pallet_count?: number | null
          prior_values?: Json | null
          returned_pallets?: number | null
          route_id: string
          run_date: string
          run_seq?: number
          source?: string
          updated_at?: string
          vendor_pickup_frac?: number | null
        }
        Update: {
          capacity_frac?: number | null
          created_at?: string
          driver?: string | null
          entered_by?: string | null
          id?: string
          missing_from_sheet?: boolean
          notes?: string | null
          pallet_count?: number | null
          prior_values?: Json | null
          returned_pallets?: number | null
          route_id?: string
          run_date?: string
          run_seq?: number
          source?: string
          updated_at?: string
          vendor_pickup_frac?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "truck_capacity_runs_route_id_fkey"
            columns: ["route_id"]
            isOneToOne: false
            referencedRelation: "truck_capacity_routes"
            referencedColumns: ["id"]
          },
        ]
      }
      truck_capacity_settings: {
        Row: {
          capacity_basis: string
          created_at: string
          dispatch_date_basis: string
          excluded_p21_codes: string[]
          id: string
          ignored_p21_route_codes: string[]
          p21_sql: string | null
          p21_transfer_sql: string | null
          singleton: boolean
          updated_at: string
          updated_by: string | null
          vendor_pickup_counts: boolean
        }
        ComputedFields: never
        Insert: {
          capacity_basis?: string
          created_at?: string
          dispatch_date_basis?: string
          excluded_p21_codes?: string[]
          id?: string
          ignored_p21_route_codes?: string[]
          p21_sql?: string | null
          p21_transfer_sql?: string | null
          singleton?: boolean
          updated_at?: string
          updated_by?: string | null
          vendor_pickup_counts?: boolean
        }
        Update: {
          capacity_basis?: string
          created_at?: string
          dispatch_date_basis?: string
          excluded_p21_codes?: string[]
          id?: string
          ignored_p21_route_codes?: string[]
          p21_sql?: string | null
          p21_transfer_sql?: string | null
          singleton?: boolean
          updated_at?: string
          updated_by?: string | null
          vendor_pickup_counts?: boolean
        }
        Relationships: []
      }
      truck_capacity_shadow_forecast_log: {
        Row: {
          created_at: string
          forecast_date: string
          id: string
          made_on: string
          method: string
          n_history: number
          predicted: number | null
          route_id: string
          source: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          forecast_date: string
          id?: string
          made_on: string
          method?: string
          n_history: number
          predicted?: number | null
          route_id: string
          source: string
        }
        Update: {
          created_at?: string
          forecast_date?: string
          id?: string
          made_on?: string
          method?: string
          n_history?: number
          predicted?: number | null
          route_id?: string
          source?: string
        }
        Relationships: [
          {
            foreignKeyName: "truck_capacity_shadow_forecast_log_route_id_fkey"
            columns: ["route_id"]
            isOneToOne: false
            referencedRelation: "truck_capacity_routes"
            referencedColumns: ["id"]
          },
        ]
      }
      truck_capacity_sheet_map: {
        Row: {
          active: boolean
          created_at: string
          id: string
          note: string | null
          route_id: string | null
          sheet_name: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          created_at?: string
          id?: string
          note?: string | null
          route_id?: string | null
          sheet_name: string
          updated_at?: string
        }
        Update: {
          active?: boolean
          created_at?: string
          id?: string
          note?: string | null
          route_id?: string | null
          sheet_name?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "truck_capacity_sheet_map_route_id_fkey"
            columns: ["route_id"]
            isOneToOne: false
            referencedRelation: "truck_capacity_routes"
            referencedColumns: ["id"]
          },
        ]
      }
      truck_capacity_sync_log: {
        Row: {
          created_at: string
          errors: NonNullable<Json>
          file_etag: string | null
          file_modified_at: string | null
          finished_at: string | null
          id: string
          rows_inserted: number
          rows_missing: number
          rows_skipped: number
          rows_updated: number
          sheets_seen: number
          source: string
          started_at: string
          status: string
          triggered_by: string | null
          unmatched_sheets: NonNullable<Json>
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          errors?: NonNullable<Json>
          file_etag?: string | null
          file_modified_at?: string | null
          finished_at?: string | null
          id?: string
          rows_inserted?: number
          rows_missing?: number
          rows_skipped?: number
          rows_updated?: number
          sheets_seen?: number
          source?: string
          started_at?: string
          status?: string
          triggered_by?: string | null
          unmatched_sheets?: NonNullable<Json>
        }
        Update: {
          created_at?: string
          errors?: NonNullable<Json>
          file_etag?: string | null
          file_modified_at?: string | null
          finished_at?: string | null
          id?: string
          rows_inserted?: number
          rows_missing?: number
          rows_skipped?: number
          rows_updated?: number
          sheets_seen?: number
          source?: string
          started_at?: string
          status?: string
          triggered_by?: string | null
          unmatched_sheets?: NonNullable<Json>
        }
        Relationships: []
      }
      truck_capacity_sync_state: {
        Row: {
          etag: string | null
          file_modified_at: string | null
          id: boolean
          last_status: string | null
          last_synced_at: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          etag?: string | null
          file_modified_at?: string | null
          id?: boolean
          last_status?: string | null
          last_synced_at?: string | null
          updated_at?: string
        }
        Update: {
          etag?: string | null
          file_modified_at?: string | null
          id?: boolean
          last_status?: string | null
          last_synced_at?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      usage_events: {
        Row: {
          action: string | null
          created_at: string
          event_type: string
          id: string
          metadata: NonNullable<Json>
          module: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          action?: string | null
          created_at?: string
          event_type: string
          id?: string
          metadata?: NonNullable<Json>
          module: string
          user_id: string
        }
        Update: {
          action?: string | null
          created_at?: string
          event_type?: string
          id?: string
          metadata?: NonNullable<Json>
          module?: string
          user_id?: string
        }
        Relationships: []
      }
      user_roles: {
        Row: {
          created_at: string
          id: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          role?: Database["public"]["Enums"]["app_role"]
          user_id?: string
        }
        Relationships: []
      }
      web_export_runs: {
        Row: {
          byte_size: number | null
          columns: Json | null
          created_at: string
          database_name: string | null
          dry_run: boolean
          error: string | null
          finished_at: string | null
          id: string
          job_id: string | null
          preview: Json | null
          procedure_name: string | null
          remote_filename: string | null
          remote_folder: string | null
          row_count: number | null
          started_at: string
          status: string
          trigger: string
          triggered_by: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          byte_size?: number | null
          columns?: Json | null
          created_at?: string
          database_name?: string | null
          dry_run?: boolean
          error?: string | null
          finished_at?: string | null
          id?: string
          job_id?: string | null
          preview?: Json | null
          procedure_name?: string | null
          remote_filename?: string | null
          remote_folder?: string | null
          row_count?: number | null
          started_at?: string
          status?: string
          trigger?: string
          triggered_by?: string | null
          updated_at?: string
        }
        Update: {
          byte_size?: number | null
          columns?: Json | null
          created_at?: string
          database_name?: string | null
          dry_run?: boolean
          error?: string | null
          finished_at?: string | null
          id?: string
          job_id?: string | null
          preview?: Json | null
          procedure_name?: string | null
          remote_filename?: string | null
          remote_folder?: string | null
          row_count?: number | null
          started_at?: string
          status?: string
          trigger?: string
          triggered_by?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      website_crawls: {
        Row: {
          completed_at: string | null
          error: string | null
          id: string
          notes: string | null
          pages_crawled: number
          skus_found: number
          started_at: string
          status: string
          triggered_by: string | null
        }
        ComputedFields: never
        Insert: {
          completed_at?: string | null
          error?: string | null
          id?: string
          notes?: string | null
          pages_crawled?: number
          skus_found?: number
          started_at?: string
          status?: string
          triggered_by?: string | null
        }
        Update: {
          completed_at?: string | null
          error?: string | null
          id?: string
          notes?: string | null
          pages_crawled?: number
          skus_found?: number
          started_at?: string
          status?: string
          triggered_by?: string | null
        }
        Relationships: []
      }
      website_items: {
        Row: {
          brand: string | null
          category: string | null
          crawl_id: string | null
          crawled_at: string
          created_at: string
          description: string | null
          detail_url: string | null
          family: string | null
          id: string
          image_url: string | null
          in_stock: boolean | null
          name: string | null
          sku: string
          stock_text: string | null
        }
        ComputedFields: never
        Insert: {
          brand?: string | null
          category?: string | null
          crawl_id?: string | null
          crawled_at?: string
          created_at?: string
          description?: string | null
          detail_url?: string | null
          family?: string | null
          id?: string
          image_url?: string | null
          in_stock?: boolean | null
          name?: string | null
          sku: string
          stock_text?: string | null
        }
        Update: {
          brand?: string | null
          category?: string | null
          crawl_id?: string | null
          crawled_at?: string
          created_at?: string
          description?: string | null
          detail_url?: string | null
          family?: string | null
          id?: string
          image_url?: string | null
          in_stock?: boolean | null
          name?: string | null
          sku?: string
          stock_text?: string | null
        }
        Relationships: []
      }
    }
    Views: {
      tc_scoreboard_v1: {
        Row: {
          excluded_no_live: number | null
          excluded_no_shadow: number | null
          hub: string | null
          live_bias_pts: number | null
          live_mae_pts: number | null
          live_w10: number | null
          live_w10_pct: number | null
          live_w5: number | null
          live_w5_pct: number | null
          median_bias_pts: number | null
          median_mae_pts: number | null
          median_w10: number | null
          median_w10_pct: number | null
          median_w5: number | null
          median_w5_pct: number | null
          newest_actual: string | null
          paired: number | null
          route_days: number | null
          score_window: string | null
        }
        ComputedFields: never
        Relationships: []
      }
      tc_scoreboard_v1_pairs: {
        Row: {
          actual: number | null
          code: string | null
          exclusion_reason: string | null
          hub: string | null
          live_abs_err: number | null
          live_err: number | null
          live_made_on: string | null
          live_value: number | null
          n_runs: number | null
          paired: boolean | null
          route_id: string | null
          run_date: string | null
          score_window: string | null
          shadow_abs_err: number | null
          shadow_err: number | null
          shadow_made_on: string | null
          shadow_source: string | null
          shadow_value: number | null
        }
        ComputedFields: never
        Relationships: [
          {
            foreignKeyName: "truck_capacity_runs_route_id_fkey"
            columns: ["route_id"]
            isOneToOne: false
            referencedRelation: "truck_capacity_routes"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Functions: {
      backfill_sku_crossref_from_formerly: {
        Args: Record<PropertyKey, never>
        Returns: number
      }
      bm_begin_send: {
        Args: { p_id: string; p_request_key: string }
        Returns: undefined
      }
      bm_cancel: { Args: { p_actor: string; p_id: string }; Returns: string }
      bm_claim: {
        Args: {
          p_ack_duplicate: boolean
          p_actor: string
          p_email: string
          p_id: string
          p_request_key: string
          p_warehouse: string
        }
        Returns: Json
      }
      bm_finish_activation: {
        Args: { p_actor: string; p_id: string }
        Returns: string
      }
      bm_mark_failed: {
        Args: {
          p_code: string
          p_id: string
          p_provider_id: string
          p_request_key: string
        }
        Returns: string
      }
      bm_mark_sent: {
        Args: { p_id: string; p_provider_id: string; p_request_key: string }
        Returns: undefined
      }
      bm_save_draft: {
        Args: {
          p_actor: string
          p_display_name: string
          p_email: string
          p_id: string
          p_warehouse: string
        }
        Returns: string
      }
      bm_stage: {
        Args: { p_id: string; p_request_key: string; p_user_id: string }
        Returns: undefined
      }
      can_manage_driver_pay: { Args: { _user_id: string }; Returns: boolean }
      claim_admin_if_none: {
        Args: Record<PropertyKey, never>
        Returns: boolean
      }
      current_sales_rep_code: {
        Args: Record<PropertyKey, never>
        Returns: string
      }
      current_user_is_branch_bound: {
        Args: Record<PropertyKey, never>
        Returns: boolean
      }
      has_role: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"]
          _user_id: string
        }
        Returns: boolean
      }
      is_capacity_alert_manager: {
        Args: Record<PropertyKey, never>
        Returns: boolean
      }
      is_driver_time_viewer: {
        Args: Record<PropertyKey, never>
        Returns: boolean
      }
      replace_spiff_run: {
        Args: {
          p_actor: string
          p_audit: Json
          p_checks: Json
          p_date_from: string
          p_date_to: string
          p_expected_edit_count: number
          p_expected_line_count: number
          p_lines: Json
          p_run_id: string
          p_totals: Json
        }
        Returns: Json
      }
      tc_shadow_log_daily: { Args: Record<PropertyKey, never>; Returns: number }
      tc_shadow_log_for: {
        Args: { p_known_before: string; p_made_on: string; p_source: string }
        Returns: number
      }
      tc_shadow_route_median: {
        Args: { p_known_before: string; p_made_on: string; p_route: string }
        Returns: {
          n_history: number
          predicted: number
        }[]
      }
    }
    Enums: {
      app_role:
        | "admin"
        | "ops_orders"
        | "ops_ar"
        | "ops_logistics"
        | "ops_reports"
        | "sales_rep"
        | "ops_logistics_admin"
        | "sales_manager"
        | "branch_manager"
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
      app_role: [
        "admin",
        "ops_orders",
        "ops_ar",
        "ops_logistics",
        "ops_reports",
        "sales_rep",
        "ops_logistics_admin",
        "sales_manager",
        "branch_manager",
      ],
    },
  },
} as const
