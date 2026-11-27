---
title: "Course SDK"
description: "What you can build with Foundry courses today: the course editor on Foundry, and the Foundry MCP tools that let an AI agent search, read, write and publish courses for you."
keywords: [course api, courses, course editor, learning, lessons, foundry_create_course, foundry_save_course_draft, authoring]
---

Foundry doesn't offer a separate Course SDK package, library or API key for your own code. Courses are built in Foundry's course editor, and an AI agent connected to [Foundry MCP](/help/developers/mcp) can read and write them for you through the same checks.

## Build in the Course Editor

Create and manage your courses from Courses in your Workspace. The editor has three areas: Lessons, Course Page and Publish. Drafts can stay incomplete while you work, and learners see nothing until you publish. How courses work for creators and learners is in [Courses](/help/foundry/courses).

## Work on Courses With an AI Agent

Give a connected app or personal token the Learning area, and an agent can work on your courses with these tools:

| Task | Tools | Scope |
| --- | --- | --- |
| Find and read published courses | `foundry_search_courses`, `foundry_get_course` | None |
| Read the courses you write | `foundry_list_my_courses`, `foundry_get_course_draft` | `learning:read` or `learning:write` |
| Write and publish a course | `foundry_create_course`, `foundry_save_course_draft`, `foundry_publish_course`, `foundry_unpublish_course` | `learning:write` |
| Learn from courses you're enrolled in | `foundry_list_my_enrollments`, `foundry_get_course_progress`, `foundry_get_lesson`, `foundry_mark_lesson_progress` | `learning:read`, and `learning:write` to mark progress |

A typical authoring session:

1. `foundry_create_course` creates an empty draft that you own.
2. `foundry_get_course_draft` returns the draft's revision and its complete course data: details, pricing, sections, lessons, quizzes, tests and exercises.
3. `foundry_save_course_draft` saves the whole data object back with the agent's changes and the current revision. Foundry validates it exactly as the course editor does.
4. `foundry_publish_course` publishes the draft as the course's next version, with a message telling learners what changed. The publishing checklist applies, and publishing needs your agreement to the current Terms of Service.

The course is an ordinary Foundry course: you own it, and you can keep editing it in the course editor. Inputs and details for each tool are in the [Tool Reference](/help/developers/mcp-tools#learning), and connecting an agent is in [Connect an AI Client](/help/developers/mcp-clients).
