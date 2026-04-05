export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type SubmissionStatus =
  | "processing"
  | "transcribing"
  | "summarizing"
  | "ready"
  | "reviewed"
  | "flagged"
  | "awarded"
  | "error"

export interface Database {
  public: {
    Tables: {
      profiles: {
        Row: {
          id: string
          full_name: string
          email: string
          phone: string | null
          address_line_1: string | null
          address_line_2: string | null
          city: string | null
          state: string | null
          zip: string | null
          is_admin: boolean
          profile_complete: boolean
          created_at: string
          updated_at: string
        }
        Insert: {
          id: string
          full_name: string
          email: string
          phone?: string | null
          address_line_1?: string | null
          address_line_2?: string | null
          city?: string | null
          state?: string | null
          zip?: string | null
          is_admin?: boolean
          profile_complete?: boolean
          created_at?: string
          updated_at?: string
        }
        Update: {
          id?: string
          full_name?: string
          email?: string
          phone?: string | null
          address_line_1?: string | null
          address_line_2?: string | null
          city?: string | null
          state?: string | null
          zip?: string | null
          is_admin?: boolean
          profile_complete?: boolean
          created_at?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "profiles_id_fkey"
            columns: ["id"]
            isOneToOne: true
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
        ]
      }
      submissions: {
        Row: {
          id: string
          user_id: string
          video_path: string
          video_duration_seconds: number | null
          transcript: string | null
          ai_summary: string | null
          ai_themes: string[] | null
          ai_feasibility: string | null
          status: SubmissionStatus
          error_message: string | null
          reviewed_by: string | null
          review_notes: string | null
          created_at: string
          updated_at: string
        }
        Insert: {
          id?: string
          user_id: string
          video_path: string
          video_duration_seconds?: number | null
          transcript?: string | null
          ai_summary?: string | null
          ai_themes?: string[] | null
          ai_feasibility?: string | null
          status?: SubmissionStatus
          error_message?: string | null
          reviewed_by?: string | null
          review_notes?: string | null
          created_at?: string
          updated_at?: string
        }
        Update: {
          id?: string
          user_id?: string
          video_path?: string
          video_duration_seconds?: number | null
          transcript?: string | null
          ai_summary?: string | null
          ai_themes?: string[] | null
          ai_feasibility?: string | null
          status?: SubmissionStatus
          error_message?: string | null
          reviewed_by?: string | null
          review_notes?: string | null
          created_at?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "submissions_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "submissions_reviewed_by_fkey"
            columns: ["reviewed_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      submission_activity: {
        Row: {
          id: string
          submission_id: string
          admin_id: string
          action: string
          notes: string | null
          previous_status: string | null
          new_status: string | null
          created_at: string
        }
        Insert: {
          id?: string
          submission_id: string
          admin_id: string
          action: string
          notes?: string | null
          previous_status?: string | null
          new_status?: string | null
          created_at?: string
        }
        Update: {
          id?: string
          submission_id?: string
          admin_id?: string
          action?: string
          notes?: string | null
          previous_status?: string | null
          new_status?: string | null
          created_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "submission_activity_submission_id_fkey"
            columns: ["submission_id"]
            isOneToOne: false
            referencedRelation: "submissions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "submission_activity_admin_id_fkey"
            columns: ["admin_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      is_admin: {
        Args: Record<string, never>
        Returns: boolean
      }
    }
    Enums: {
      [_ in never]: never
    }
  }
}

// Convenience type aliases
export type Profile = Database["public"]["Tables"]["profiles"]["Row"]
export type ProfileInsert = Database["public"]["Tables"]["profiles"]["Insert"]
export type ProfileUpdate = Database["public"]["Tables"]["profiles"]["Update"]

export type Submission = Database["public"]["Tables"]["submissions"]["Row"]
export type SubmissionInsert = Database["public"]["Tables"]["submissions"]["Insert"]
export type SubmissionUpdate = Database["public"]["Tables"]["submissions"]["Update"]

export type SubmissionActivity = Database["public"]["Tables"]["submission_activity"]["Row"]
export type SubmissionActivityInsert = Database["public"]["Tables"]["submission_activity"]["Insert"]
