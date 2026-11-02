CREATE TYPE "public"."history_action" AS ENUM('created', 'updated', 'deleted', 'conflict_copy');--> statement-breakpoint
CREATE TYPE "public"."review_reason" AS ENUM('sync_conflict', 'possible_duplicate');--> statement-breakpoint
CREATE TABLE "observation_history" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"observation_id" uuid NOT NULL,
	"version" integer NOT NULL,
	"action" "history_action" NOT NULL,
	"snapshot" jsonb NOT NULL,
	"changed_by" uuid NOT NULL,
	"changed_at" timestamp with time zone NOT NULL,
	"recorded_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "observation_history_version_check" CHECK ("observation_history"."version" >= 1)
);
--> statement-breakpoint
CREATE TABLE "review_flags" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"observation_id" uuid NOT NULL,
	"reason" "review_reason" NOT NULL,
	"history_id" uuid,
	"duplicate_of_id" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"resolved_at" timestamp with time zone,
	"resolved_by" uuid
);
--> statement-breakpoint
ALTER TABLE "observation_history" ADD CONSTRAINT "observation_history_observation_id_observations_id_fk" FOREIGN KEY ("observation_id") REFERENCES "public"."observations"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "observation_history" ADD CONSTRAINT "observation_history_changed_by_users_id_fk" FOREIGN KEY ("changed_by") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "review_flags" ADD CONSTRAINT "review_flags_observation_id_observations_id_fk" FOREIGN KEY ("observation_id") REFERENCES "public"."observations"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "review_flags" ADD CONSTRAINT "review_flags_history_id_observation_history_id_fk" FOREIGN KEY ("history_id") REFERENCES "public"."observation_history"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "review_flags" ADD CONSTRAINT "review_flags_duplicate_of_id_observations_id_fk" FOREIGN KEY ("duplicate_of_id") REFERENCES "public"."observations"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "review_flags" ADD CONSTRAINT "review_flags_resolved_by_users_id_fk" FOREIGN KEY ("resolved_by") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "observation_history_observation_id_idx" ON "observation_history" USING btree ("observation_id","version");--> statement-breakpoint
CREATE INDEX "review_flags_observation_id_idx" ON "review_flags" USING btree ("observation_id");--> statement-breakpoint
CREATE INDEX "review_flags_resolved_at_idx" ON "review_flags" USING btree ("resolved_at");--> statement-breakpoint
-- Written by hand (Drizzle does not generate triggers). History rows are an audit log, so
-- they can be added but never changed or removed, even by the API's own database user.
CREATE FUNCTION "observation_history_append_only"() RETURNS trigger AS $$
BEGIN
	RAISE EXCEPTION 'observation_history rows cannot be changed or deleted';
END;
$$ LANGUAGE plpgsql;--> statement-breakpoint
CREATE TRIGGER "observation_history_no_update_or_delete" BEFORE UPDATE OR DELETE ON "observation_history" FOR EACH ROW EXECUTE FUNCTION "observation_history_append_only"();--> statement-breakpoint
CREATE TRIGGER "observation_history_no_truncate" BEFORE TRUNCATE ON "observation_history" FOR EACH STATEMENT EXECUTE FUNCTION "observation_history_append_only"();
