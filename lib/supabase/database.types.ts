export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[];

export type BusinessStatus =
  | "draft"
  | "pending"
  | "published"
  | "rejected"
  | "sold"
  | "leased"
  | "withdrawn";

export type ListingType = "business" | "commercial_space";

export type SpaceType =
  | "retail_shop"
  | "restaurant_cafe"
  | "office"
  | "warehouse"
  | "industrial"
  | "commercial_land"
  | "other";

export type ListingPurpose = "rent" | "lease";

export type FurnishedOption =
  | "furnished"
  | "semi_furnished"
  | "unfurnished"
  | "not_applicable";

export type ProfileRole = "buyer" | "seller" | "broker" | "admin";

export type EnquiryStatus =
  | "new"
  | "read"
  | "responded"
  | "closed"
  | "contacted"
  | "qualified"
  | "contact_shared";

export type ListingContactType =
  | "owner"
  | "broker_agent"
  | "authorised_representative";

export type NotificationType =
  | "listing_submitted"
  | "listing_approved"
  | "listing_rejected"
  | "new_enquiry"
  | "enquiry_response"
  | "listing_sold"
  | "listing_leased"
  | "listing_resubmitted";

export type Database = {
  public: {
    Tables: {
      profiles: {
        Row: {
          id: string;
          role: ProfileRole;
          full_name: string | null;
          phone: string | null;
          company_name: string | null;
          display_name: string | null;
          bio: string | null;
          avatar_storage_path: string | null;
          website: string | null;
          city: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id: string;
          role?: ProfileRole;
          full_name?: string | null;
          phone?: string | null;
          company_name?: string | null;
          display_name?: string | null;
          bio?: string | null;
          avatar_storage_path?: string | null;
          website?: string | null;
          city?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          role?: ProfileRole;
          full_name?: string | null;
          phone?: string | null;
          company_name?: string | null;
          display_name?: string | null;
          bio?: string | null;
          avatar_storage_path?: string | null;
          website?: string | null;
          city?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      states: {
        Row: {
          id: string;
          name: string;
          code: string;
          created_at: string;
        };
        Insert: {
          id?: string;
          name: string;
          code: string;
          created_at?: string;
        };
        Update: {
          id?: string;
          name?: string;
          code?: string;
          created_at?: string;
        };
        Relationships: [];
      };
      districts: {
        Row: {
          id: string;
          state_id: string;
          name: string;
          created_at: string;
        };
        Insert: {
          id?: string;
          state_id: string;
          name: string;
          created_at?: string;
        };
        Update: {
          id?: string;
          state_id?: string;
          name?: string;
          created_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "districts_state_id_fkey";
            columns: ["state_id"];
            referencedRelation: "states";
            referencedColumns: ["id"];
          },
        ];
      };
      cities: {
        Row: {
          id: string;
          district_id: string;
          name: string;
          created_at: string;
        };
        Insert: {
          id?: string;
          district_id: string;
          name: string;
          created_at?: string;
        };
        Update: {
          id?: string;
          district_id?: string;
          name?: string;
          created_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "cities_district_id_fkey";
            columns: ["district_id"];
            referencedRelation: "districts";
            referencedColumns: ["id"];
          },
        ];
      };
      localities: {
        Row: {
          id: string;
          city_id: string;
          name: string;
          created_at: string;
        };
        Insert: {
          id?: string;
          city_id: string;
          name: string;
          created_at?: string;
        };
        Update: {
          id?: string;
          city_id?: string;
          name?: string;
          created_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "localities_city_id_fkey";
            columns: ["city_id"];
            referencedRelation: "cities";
            referencedColumns: ["id"];
          },
        ];
      };
      categories: {
        Row: {
          id: string;
          name: string;
          slug: string;
          parent_id: string | null;
          is_active: boolean;
          created_at: string;
        };
        Insert: {
          id?: string;
          name: string;
          slug: string;
          parent_id?: string | null;
          is_active?: boolean;
          created_at?: string;
        };
        Update: {
          id?: string;
          name?: string;
          slug?: string;
          parent_id?: string | null;
          is_active?: boolean;
          created_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "categories_parent_id_fkey";
            columns: ["parent_id"];
            referencedRelation: "categories";
            referencedColumns: ["id"];
          },
        ];
      };
      businesses: {
        Row: {
          id: string;
          seller_id: string | null;
          title: string;
          slug: string;
          description: string | null;
          asking_price: number | null;
          annual_revenue: number | null;
          annual_profit: number | null;
          ebitda: number | null;
          established_year: number | null;
          employees: number | null;
          category_id: string | null;
          state_id: string | null;
          district_id: string | null;
          city_id: string | null;
          locality_id: string | null;
          locality_name: string | null;
          reason_for_sale: string | null;
          status: BusinessStatus;
          is_premium: boolean;
          is_verified: boolean;
          rejection_reason: string | null;
          submitted_at: string | null;
          reviewed_at: string | null;
          reviewed_by: string | null;
          created_at: string;
          updated_at: string;
          listing_type: ListingType;
          space_type: SpaceType | null;
          listing_purpose: ListingPurpose | null;
          monthly_rent: number | null;
          security_deposit: number | null;
          area_sqft: number | null;
          floor: string | null;
          parking_spaces: number | null;
          furnished: FurnishedOption | null;
          lease_term_months: number | null;
          available_from: string | null;
          business_usage: string | null;
          closed_at: string | null;
          published_at: string | null;
          supersedes_id: string | null;
        };
        Insert: {
          id?: string;
          seller_id?: string | null;
          title: string;
          slug: string;
          description?: string | null;
          asking_price?: number | null;
          annual_revenue?: number | null;
          annual_profit?: number | null;
          ebitda?: number | null;
          established_year?: number | null;
          employees?: number | null;
          category_id?: string | null;
          state_id?: string | null;
          district_id?: string | null;
          city_id?: string | null;
          locality_id?: string | null;
          locality_name?: string | null;
          reason_for_sale?: string | null;
          status?: BusinessStatus;
          is_premium?: boolean;
          is_verified?: boolean;
          rejection_reason?: string | null;
          submitted_at?: string | null;
          reviewed_at?: string | null;
          reviewed_by?: string | null;
          created_at?: string;
          updated_at?: string;
          listing_type?: ListingType;
          space_type?: SpaceType | null;
          listing_purpose?: ListingPurpose | null;
          monthly_rent?: number | null;
          security_deposit?: number | null;
          area_sqft?: number | null;
          floor?: string | null;
          parking_spaces?: number | null;
          furnished?: FurnishedOption | null;
          lease_term_months?: number | null;
          available_from?: string | null;
          business_usage?: string | null;
          closed_at?: string | null;
          published_at?: string | null;
          supersedes_id?: string | null;
        };
        Update: {
          id?: string;
          seller_id?: string | null;
          title?: string;
          slug?: string;
          description?: string | null;
          asking_price?: number | null;
          annual_revenue?: number | null;
          annual_profit?: number | null;
          ebitda?: number | null;
          established_year?: number | null;
          employees?: number | null;
          category_id?: string | null;
          state_id?: string | null;
          district_id?: string | null;
          city_id?: string | null;
          locality_id?: string | null;
          locality_name?: string | null;
          reason_for_sale?: string | null;
          status?: BusinessStatus;
          is_premium?: boolean;
          is_verified?: boolean;
          rejection_reason?: string | null;
          submitted_at?: string | null;
          reviewed_at?: string | null;
          reviewed_by?: string | null;
          created_at?: string;
          updated_at?: string;
          listing_type?: ListingType;
          space_type?: SpaceType | null;
          listing_purpose?: ListingPurpose | null;
          monthly_rent?: number | null;
          security_deposit?: number | null;
          area_sqft?: number | null;
          floor?: string | null;
          parking_spaces?: number | null;
          furnished?: FurnishedOption | null;
          lease_term_months?: number | null;
          available_from?: string | null;
          business_usage?: string | null;
          closed_at?: string | null;
          published_at?: string | null;
          supersedes_id?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "businesses_seller_id_fkey";
            columns: ["seller_id"];
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "businesses_reviewed_by_fkey";
            columns: ["reviewed_by"];
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "businesses_category_id_fkey";
            columns: ["category_id"];
            referencedRelation: "categories";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "businesses_state_id_fkey";
            columns: ["state_id"];
            referencedRelation: "states";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "businesses_district_id_fkey";
            columns: ["district_id"];
            referencedRelation: "districts";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "businesses_city_id_fkey";
            columns: ["city_id"];
            referencedRelation: "cities";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "businesses_locality_id_fkey";
            columns: ["locality_id"];
            referencedRelation: "localities";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "businesses_supersedes_id_fkey";
            columns: ["supersedes_id"];
            referencedRelation: "businesses";
            referencedColumns: ["id"];
          },
        ];
      };
      business_images: {
        Row: {
          id: string;
          business_id: string;
          image_url: string;
          storage_path: string | null;
          sort_order: number;
          is_primary: boolean;
          created_at: string;
        };
        Insert: {
          id?: string;
          business_id: string;
          image_url: string;
          storage_path?: string | null;
          sort_order?: number;
          is_primary?: boolean;
          created_at?: string;
        };
        Update: {
          id?: string;
          business_id?: string;
          image_url?: string;
          storage_path?: string | null;
          sort_order?: number;
          is_primary?: boolean;
          created_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "business_images_business_id_fkey";
            columns: ["business_id"];
            referencedRelation: "businesses";
            referencedColumns: ["id"];
          },
        ];
      };
      listing_seller_contacts: {
        Row: {
          business_id: string;
          contact_name: string | null;
          mobile_e164: string | null;
          email: string | null;
          contact_type: ListingContactType | null;
          sharing_authorised: boolean;
          owner_consent_at: string | null;
          owner_consent_by: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          business_id: string;
          contact_name?: string | null;
          mobile_e164?: string | null;
          email?: string | null;
          contact_type?: ListingContactType | null;
          sharing_authorised?: boolean;
          owner_consent_at?: string | null;
          owner_consent_by?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          business_id?: string;
          contact_name?: string | null;
          mobile_e164?: string | null;
          email?: string | null;
          contact_type?: ListingContactType | null;
          sharing_authorised?: boolean;
          owner_consent_at?: string | null;
          owner_consent_by?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "listing_seller_contacts_business_id_fkey";
            columns: ["business_id"];
            referencedRelation: "businesses";
            referencedColumns: ["id"];
          },
        ];
      };
      enquiry_admin_notes: {
        Row: {
          enquiry_id: string;
          notes: string;
          updated_by: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          enquiry_id: string;
          notes?: string;
          updated_by?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          enquiry_id?: string;
          notes?: string;
          updated_by?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "enquiry_admin_notes_enquiry_id_fkey";
            columns: ["enquiry_id"];
            referencedRelation: "enquiries";
            referencedColumns: ["id"];
          },
        ];
      };
      enquiry_contact_shares: {
        Row: {
          id: string;
          enquiry_id: string;
          business_id: string;
          buyer_id: string;
          shared_by: string;
          shared_at: string;
          note: string | null;
        };
        Insert: {
          id?: string;
          enquiry_id: string;
          business_id: string;
          buyer_id: string;
          shared_by: string;
          shared_at?: string;
          note?: string | null;
        };
        Update: {
          id?: string;
          enquiry_id?: string;
          business_id?: string;
          buyer_id?: string;
          shared_by?: string;
          shared_at?: string;
          note?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "enquiry_contact_shares_enquiry_id_fkey";
            columns: ["enquiry_id"];
            referencedRelation: "enquiries";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "enquiry_contact_shares_business_id_fkey";
            columns: ["business_id"];
            referencedRelation: "businesses";
            referencedColumns: ["id"];
          },
        ];
      };
      enquiries: {
        Row: {
          id: string;
          business_id: string;
          buyer_id: string;
          seller_id: string;
          message: string;
          status: EnquiryStatus;
          seller_response: string | null;
          created_at: string;
          updated_at: string;
          responded_at: string | null;
        };
        Insert: {
          id?: string;
          business_id: string;
          buyer_id: string;
          seller_id?: string;
          message: string;
          status?: EnquiryStatus;
          seller_response?: string | null;
          created_at?: string;
          updated_at?: string;
          responded_at?: string | null;
        };
        Update: {
          id?: string;
          business_id?: string;
          buyer_id?: string;
          seller_id?: string;
          message?: string;
          status?: EnquiryStatus;
          seller_response?: string | null;
          created_at?: string;
          updated_at?: string;
          responded_at?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "enquiries_business_id_fkey";
            columns: ["business_id"];
            referencedRelation: "businesses";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "enquiries_buyer_id_fkey";
            columns: ["buyer_id"];
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "enquiries_seller_id_fkey";
            columns: ["seller_id"];
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      favorites: {
        Row: {
          id: string;
          user_id: string;
          business_id: string;
          created_at: string;
        };
        Insert: {
          id?: string;
          user_id: string;
          business_id: string;
          created_at?: string;
        };
        Update: {
          id?: string;
          user_id?: string;
          business_id?: string;
          created_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "favorites_business_id_fkey";
            columns: ["business_id"];
            referencedRelation: "businesses";
            referencedColumns: ["id"];
          },
        ];
      };
      notification_preferences: {
        Row: {
          user_id: string;
          email_enabled: boolean;
          in_app_enabled: boolean;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          user_id: string;
          email_enabled?: boolean;
          in_app_enabled?: boolean;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          user_id?: string;
          email_enabled?: boolean;
          in_app_enabled?: boolean;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      notification_deliveries: {
        Row: {
          id: string;
          notification_id: string;
          channel: "email";
          status:
            | "PENDING"
            | "SENT"
            | "FAILED"
            | "SKIPPED"
            | "DISABLED";
          provider_message_id: string | null;
          attempts: number;
          last_error_code: string | null;
          sent_at: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          notification_id: string;
          channel: "email";
          status?:
            | "PENDING"
            | "SENT"
            | "FAILED"
            | "SKIPPED"
            | "DISABLED";
          provider_message_id?: string | null;
          attempts?: number;
          last_error_code?: string | null;
          sent_at?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          notification_id?: string;
          channel?: "email";
          status?:
            | "PENDING"
            | "SENT"
            | "FAILED"
            | "SKIPPED"
            | "DISABLED";
          provider_message_id?: string | null;
          attempts?: number;
          last_error_code?: string | null;
          sent_at?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "notification_deliveries_notification_id_fkey";
            columns: ["notification_id"];
            referencedRelation: "notifications";
            referencedColumns: ["id"];
          },
        ];
      };
      notifications: {
        Row: {
          id: string;
          user_id: string;
          type: NotificationType;
          title: string;
          message: string;
          business_id: string | null;
          enquiry_id: string | null;
          is_read: boolean;
          created_at: string;
        };
        Insert: {
          id?: string;
          user_id: string;
          type: NotificationType;
          title: string;
          message: string;
          business_id?: string | null;
          enquiry_id?: string | null;
          is_read?: boolean;
          created_at?: string;
        };
        Update: {
          id?: string;
          user_id?: string;
          type?: NotificationType;
          title?: string;
          message?: string;
          business_id?: string | null;
          enquiry_id?: string | null;
          is_read?: boolean;
          created_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "notifications_business_id_fkey";
            columns: ["business_id"];
            referencedRelation: "businesses";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "notifications_enquiry_id_fkey";
            columns: ["enquiry_id"];
            referencedRelation: "enquiries";
            referencedColumns: ["id"];
          },
        ];
      };
      ai_markets: {
        Row: {
          id: string;
          slug: string;
          city: string;
          state: string;
          country: string;
          is_active: boolean;
          discovery_enabled: boolean;
          social_enabled: boolean;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          slug: string;
          city: string;
          state: string;
          country?: string;
          is_active?: boolean;
          discovery_enabled?: boolean;
          social_enabled?: boolean;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          slug?: string;
          city?: string;
          state?: string;
          country?: string;
          is_active?: boolean;
          discovery_enabled?: boolean;
          social_enabled?: boolean;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      ai_integrations: {
        Row: {
          id: string;
          provider_key: string;
          display_name: string;
          is_enabled: boolean;
          config: Json;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          provider_key: string;
          display_name: string;
          is_enabled?: boolean;
          config?: Json;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          provider_key?: string;
          display_name?: string;
          is_enabled?: boolean;
          config?: Json;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      ai_activity_logs: {
        Row: {
          id: string;
          module: "shared" | "discovery" | "social" | "cron" | "settings";
          action: string;
          actor_user_id: string | null;
          entity_type: string | null;
          entity_id: string | null;
          status: "ok" | "error" | "denied" | "skipped";
          message: string | null;
          metadata: Json;
          created_at: string;
        };
        Insert: {
          id?: string;
          module: "shared" | "discovery" | "social" | "cron" | "settings";
          action: string;
          actor_user_id?: string | null;
          entity_type?: string | null;
          entity_id?: string | null;
          status?: "ok" | "error" | "denied" | "skipped";
          message?: string | null;
          metadata?: Json;
          created_at?: string;
        };
        Update: {
          id?: string;
          module?: "shared" | "discovery" | "social" | "cron" | "settings";
          action?: string;
          actor_user_id?: string | null;
          entity_type?: string | null;
          entity_id?: string | null;
          status?: "ok" | "error" | "denied" | "skipped";
          message?: string | null;
          metadata?: Json;
          created_at?: string;
        };
        Relationships: [];
      };
      ai_usage_events: {
        Row: {
          id: string;
          module: "shared" | "discovery" | "social" | "cron" | "settings";
          provider_key: string;
          operation: string;
          actor_user_id: string | null;
          prompt_tokens: number | null;
          completion_tokens: number | null;
          total_tokens: number | null;
          estimated_cost_usd: number | null;
          reserved_cost_usd: number | null;
          reservation_status: "reserved" | "final" | "released" | "expired";
          expires_at: string | null;
          finalized_at: string | null;
          metadata: Json;
          created_at: string;
        };
        Insert: {
          id?: string;
          module: "shared" | "discovery" | "social" | "cron" | "settings";
          provider_key: string;
          operation: string;
          actor_user_id?: string | null;
          prompt_tokens?: number | null;
          completion_tokens?: number | null;
          total_tokens?: number | null;
          estimated_cost_usd?: number | null;
          reserved_cost_usd?: number | null;
          reservation_status?: "reserved" | "final" | "released" | "expired";
          expires_at?: string | null;
          finalized_at?: string | null;
          metadata?: Json;
          created_at?: string;
        };
        Update: {
          id?: string;
          module?: "shared" | "discovery" | "social" | "cron" | "settings";
          provider_key?: string;
          operation?: string;
          actor_user_id?: string | null;
          prompt_tokens?: number | null;
          completion_tokens?: number | null;
          total_tokens?: number | null;
          estimated_cost_usd?: number | null;
          reserved_cost_usd?: number | null;
          reservation_status?: "reserved" | "final" | "released" | "expired";
          expires_at?: string | null;
          finalized_at?: string | null;
          metadata?: Json;
          created_at?: string;
        };
        Relationships: [];
      };
      ai_job_runs: {
        Row: {
          id: string;
          job_name: string;
          status: "running" | "succeeded" | "failed" | "skipped";
          attempt: number;
          started_at: string;
          heartbeat_at: string;
          finished_at: string | null;
          error_message: string | null;
          metadata: Json;
        };
        Insert: {
          id?: string;
          job_name: string;
          status: "running" | "succeeded" | "failed" | "skipped";
          attempt?: number;
          started_at?: string;
          heartbeat_at?: string;
          finished_at?: string | null;
          error_message?: string | null;
          metadata?: Json;
        };
        Update: {
          id?: string;
          job_name?: string;
          status?: "running" | "succeeded" | "failed" | "skipped";
          attempt?: number;
          started_at?: string;
          heartbeat_at?: string;
          finished_at?: string | null;
          error_message?: string | null;
          metadata?: Json;
        };
        Relationships: [];
      };
      ai_discovery_sources: {
        Row: {
          source_key: string;
          display_name: string;
          availability: "available" | "unavailable" | "disabled" | "needs_config";
          is_enabled: boolean;
          config: Json;
          notes: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          source_key: string;
          display_name: string;
          availability?: "available" | "unavailable" | "disabled" | "needs_config";
          is_enabled?: boolean;
          config?: Json;
          notes?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          source_key?: string;
          display_name?: string;
          availability?: "available" | "unavailable" | "disabled" | "needs_config";
          is_enabled?: boolean;
          config?: Json;
          notes?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      ai_discovery_runs: {
        Row: {
          id: string;
          market_id: string;
          triggered_by: string | null;
          trigger_type: "manual_search" | "manual_url" | "cron";
          status: "queued" | "running" | "succeeded" | "failed" | "skipped";
          source_keys: string[];
          query: string | null;
          candidates_found: number;
          leads_created: number;
          error_message: string | null;
          metadata: Json;
          started_at: string;
          finished_at: string | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          market_id: string;
          triggered_by?: string | null;
          trigger_type: "manual_search" | "manual_url" | "cron";
          status?: "queued" | "running" | "succeeded" | "failed" | "skipped";
          source_keys?: string[];
          query?: string | null;
          candidates_found?: number;
          leads_created?: number;
          error_message?: string | null;
          metadata?: Json;
          started_at?: string;
          finished_at?: string | null;
          created_at?: string;
        };
        Update: {
          id?: string;
          market_id?: string;
          triggered_by?: string | null;
          trigger_type?: "manual_search" | "manual_url" | "cron";
          status?: "queued" | "running" | "succeeded" | "failed" | "skipped";
          source_keys?: string[];
          query?: string | null;
          candidates_found?: number;
          leads_created?: number;
          error_message?: string | null;
          metadata?: Json;
          started_at?: string;
          finished_at?: string | null;
          created_at?: string;
        };
        Relationships: [];
      };
      ai_discovery_leads: {
        Row: {
          id: string;
          market_id: string;
          run_id: string | null;
          source_key: string;
          source_url: string;
          source_url_normalized: string;
          source_platform: string;
          discovered_at: string;
          status:
            | "pending_review"
            | "approved_for_conversion"
            | "rejected"
            | "duplicate"
            | "permission_required"
            | "archived";
          seller_permission: "unknown" | "granted" | "denied" | "not_applicable";
          title: string | null;
          business_name: string | null;
          normalized_name: string | null;
          locality_name: string | null;
          city: string | null;
          state: string | null;
          category_guess: string | null;
          asking_price: number | null;
          annual_revenue: number | null;
          annual_profit: number | null;
          description: string | null;
          extracted: Json;
          field_provenance: Json;
          confidence: number | null;
          evidence: Json;
          admin_notes: string | null;
          manual_corrections: Json;
          converted_business_id: string | null;
          converted_at: string | null;
          reviewed_by: string | null;
          reviewed_at: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          market_id: string;
          run_id?: string | null;
          source_key: string;
          source_url: string;
          source_url_normalized: string;
          source_platform: string;
          discovered_at?: string;
          status?:
            | "pending_review"
            | "approved_for_conversion"
            | "rejected"
            | "duplicate"
            | "permission_required"
            | "archived";
          seller_permission?: "unknown" | "granted" | "denied" | "not_applicable";
          title?: string | null;
          business_name?: string | null;
          normalized_name?: string | null;
          locality_name?: string | null;
          city?: string | null;
          state?: string | null;
          category_guess?: string | null;
          asking_price?: number | null;
          annual_revenue?: number | null;
          annual_profit?: number | null;
          description?: string | null;
          extracted?: Json;
          field_provenance?: Json;
          confidence?: number | null;
          evidence?: Json;
          admin_notes?: string | null;
          manual_corrections?: Json;
          converted_business_id?: string | null;
          converted_at?: string | null;
          reviewed_by?: string | null;
          reviewed_at?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          market_id?: string;
          run_id?: string | null;
          source_key?: string;
          source_url?: string;
          source_url_normalized?: string;
          source_platform?: string;
          discovered_at?: string;
          status?:
            | "pending_review"
            | "approved_for_conversion"
            | "rejected"
            | "duplicate"
            | "permission_required"
            | "archived";
          seller_permission?: "unknown" | "granted" | "denied" | "not_applicable";
          title?: string | null;
          business_name?: string | null;
          normalized_name?: string | null;
          locality_name?: string | null;
          city?: string | null;
          state?: string | null;
          category_guess?: string | null;
          asking_price?: number | null;
          annual_revenue?: number | null;
          annual_profit?: number | null;
          description?: string | null;
          extracted?: Json;
          field_provenance?: Json;
          confidence?: number | null;
          evidence?: Json;
          admin_notes?: string | null;
          manual_corrections?: Json;
          converted_business_id?: string | null;
          converted_at?: string | null;
          reviewed_by?: string | null;
          reviewed_at?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      ai_discovery_lead_contacts: {
        Row: {
          lead_id: string;
          contact_name: string | null;
          mobile_e164: string | null;
          email: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          lead_id: string;
          contact_name?: string | null;
          mobile_e164?: string | null;
          email?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          lead_id?: string;
          contact_name?: string | null;
          mobile_e164?: string | null;
          email?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      ai_discovery_duplicate_matches: {
        Row: {
          id: string;
          lead_id: string;
          match_kind: "discovery_lead" | "business" | "commercial_space";
          matched_lead_id: string | null;
          matched_business_id: string | null;
          score: number;
          reasons: Json;
          created_at: string;
        };
        Insert: {
          id?: string;
          lead_id: string;
          match_kind: "discovery_lead" | "business" | "commercial_space";
          matched_lead_id?: string | null;
          matched_business_id?: string | null;
          score?: number;
          reasons?: Json;
          created_at?: string;
        };
        Update: {
          id?: string;
          lead_id?: string;
          match_kind?: "discovery_lead" | "business" | "commercial_space";
          matched_lead_id?: string | null;
          matched_business_id?: string | null;
          score?: number;
          reasons?: Json;
          created_at?: string;
        };
        Relationships: [];
      };
    };
    Views: {
      public_seller_profiles: {
        Row: {
          id: string;
          display_name: string;
          company_name: string | null;
          bio: string | null;
          avatar_storage_path: string | null;
          website: string | null;
          city: string | null;
          member_since: string;
        };
        Relationships: [];
      };
    };
    Functions: {
      is_admin: {
        Args: Record<string, never>;
        Returns: boolean;
      };
      is_business_owner: {
        Args: { p_business_id: string };
        Returns: boolean;
      };
      promote_to_seller: {
        Args: Record<string, never>;
        Returns: boolean;
      };
      set_primary_business_image: {
        Args: { p_image_id: string };
        Returns: boolean;
      };
      owner_can_edit_business_images: {
        Args: { p_business_id: string };
        Returns: boolean;
      };
      transition_listing_status: {
        Args: { p_listing_id: string; p_new_status: string };
        Returns: Database["public"]["Tables"]["businesses"]["Row"];
      };
      get_public_closed_listing: {
        Args: { p_listing_id: string };
        Returns: {
          id: string;
          title: string;
          status: string;
          listing_type: string;
          category_name: string | null;
          location_label: string | null;
          primary_image_url: string | null;
          closed_at: string | null;
        }[];
      };
      approve_listing_edit_revision: {
        Args: { p_revision_id: string };
        Returns: Database["public"]["Tables"]["businesses"]["Row"];
      };
      ai_claim_budget_usage: {
        Args: {
          p_module: string;
          p_provider_key: string;
          p_operation: string;
          p_actor_user_id: string | null;
          p_estimated_cost_usd: number;
          p_budget_usd: number;
          p_metadata?: Json;
          p_ttl_seconds?: number;
        };
        Returns: string;
      };
      ai_finalize_budget_usage: {
        Args: {
          p_usage_id: string;
          p_provider_key: string;
          p_estimated_cost_usd: number | null;
          p_prompt_tokens?: number | null;
          p_completion_tokens?: number | null;
          p_total_tokens?: number | null;
          p_metadata?: Json;
        };
        Returns: string;
      };
      ai_release_budget_usage: {
        Args: {
          p_usage_id: string;
          p_metadata?: Json;
        };
        Returns: string;
      };
      ai_recover_stale_job_runs: {
        Args: {
          p_max_age_seconds?: number;
        };
        Returns: number;
      };
    };
    Enums: Record<string, never>;
    CompositeTypes: Record<string, never>;
  };
};

export type BusinessRow = Database["public"]["Tables"]["businesses"]["Row"];
export type ProfileRow = Database["public"]["Tables"]["profiles"]["Row"];
export type EnquiryRow = Database["public"]["Tables"]["enquiries"]["Row"];
export type ListingSellerContactRow =
  Database["public"]["Tables"]["listing_seller_contacts"]["Row"];
export type EnquiryAdminNotesRow =
  Database["public"]["Tables"]["enquiry_admin_notes"]["Row"];
export type EnquiryContactShareRow =
  Database["public"]["Tables"]["enquiry_contact_shares"]["Row"];
export type FavoriteRow = Database["public"]["Tables"]["favorites"]["Row"];
export type NotificationRow =
  Database["public"]["Tables"]["notifications"]["Row"];
export type NotificationPreferencesRow =
  Database["public"]["Tables"]["notification_preferences"]["Row"];
export type NotificationDeliveryRow =
  Database["public"]["Tables"]["notification_deliveries"]["Row"];
