import { integer, sqliteTable, text } from "drizzle-orm/sqlite-core";
import { base, bool, json, practice } from "./_base";

export const templates = sqliteTable("templates", {
  ...base(),
  type: text("type", { enum: ["first_text", "follow_up_text", "voicemail", "video_script", "visit_confirmation", "handoff_note"] }).notNull(),
  title: text("title").notNull(),
  body: text("body").notNull(),
  isExample: bool("is_example").notNull().default(false),
});

export const victorQuestions = sqliteTable("victor_questions", {
  ...base(),
  sortOrder: integer("sort_order").notNull(),
  question: text("question").notNull(),
  status: text("status", { enum: ["not_asked", "asked", "answered"] }).notNull().default("not_asked"),
  answer: text("answer"),
});

export const storeProfile = sqliteTable("store_profile", {
  ...base(),
  key: text("key").notNull(),
  value: text("value").notNull().default("?"),
  verified: bool("verified").notNull().default(false),
});

export const milestones = sqliteTable("milestones", {
  ...base(),
  sortOrder: integer("sort_order").notNull(),
  title: text("title").notNull(),
  target: integer("target"),
  progress: integer("progress").notNull().default(0),
  done: bool("done").notNull().default(false),
});

export const libraryLinks = sqliteTable("library_links", {
  ...base(),
  title: text("title").notNull(),
  url: text("url"),
  type: text("type").notNull(), // site, book, course, report, rule
  topic: text("topic").notNull(),
  notes: text("notes"),
});

export const quizQuestions = sqliteTable("quiz_questions", {
  ...base(),
  question: text("question").notNull(),
  answer: text("answer").notNull(),
  choices: json<string[]>("choices").notNull(),
  topic: text("topic", { enum: ["trims", "specs", "objections", "market", "process"] }).notNull(),
  sourceUrl: text("source_url"),
  verified: bool("verified").notNull().default(false),
  isExample: bool("is_example").notNull().default(false),
});

export const quizAttempts = sqliteTable("quiz_attempts", {
  ...base(), ...practice(),
  questionId: text("question_id").notNull().references(() => quizQuestions.id, { onDelete: "cascade" }),
  answeredOn: text("answered_on").notNull(),
  correct: bool("correct").notNull(),
  nextDueOn: text("next_due_on"),
});
