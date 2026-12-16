import { useState } from "react";
import { Link, useNavigate } from "../../components/ApplicationNavigation";
import { AnalyticsChart } from "../InsightsChart";
import { MetricCard as Metric } from "../MetricCard";
import {
  ChartCard,
  barOption,
  hasRecorded,
  number,
  sectionEmpty,
  type Visual
} from "./shared";

export function RecruitmentSection({ visual }: { visual: Visual }) {
  const navigate = useNavigate();
  const data = visual.advanced!.recruitment;
  const projects = data.projects;
  return (
    <>
      <h3>Recruitment outcomes</h3>
      {projects.length ? (
        <>
          <ChartCard>
            <AnalyticsChart
              title="Recruitment outcomes by project"
              description="Views, applications, offers, and acceptances. Select a project bar to manage it."
              height={Math.max(290, projects.length * 44)}
              option={barOption(
                projects.map(row => row.title),
                [
                  { name: "Views", values: projects.map(row => row.views) },
                  { name: "Applications", values: projects.map(row => row.bids) },
                  { name: "Offers", values: projects.map(row => row.offers) },
                  { name: "Acceptances", values: projects.map(row => row.acceptances) }
                ],
                true
              )}
              onSelect={(name, index) => {
                const row =
                  index !== undefined
                    ? projects[index]
                    : projects.find(project => project.title === name);
                if (row) navigate(`/manage/${row.id}`);
              }}
            />
          </ChartCard>
          <div className="creator-analytics-detail-grid">
            {projects.map(row => (
              <ChartCard key={row.id}>
                <h4>
                  <Link to={`/manage/${row.id}`}>{row.title}</Link>
                </h4>
                <div className="creator-analytics-flow">
                  <span>{number(row.views)} views</span>
                  <span>{number(row.bids)} applications</span>
                  <span>{number(row.offers)} offers</span>
                  <span>{number(row.acceptances)} accepted</span>
                </div>
                {row.medianResponseHours !== null && (
                  <p className="small muted">
                    Median response: {row.medianResponseHours.toFixed(1)} hours
                  </p>
                )}
              </ChartCard>
            ))}
          </div>
        </>
      ) : (
        sectionEmpty("No recruiting activity in this period.")
      )}
    </>
  );
}

export function LearningSection({ visual }: { visual: Visual }) {
  const data = visual.advanced!.learning;
  const courses = data.courses;
  const [selected, setSelected] = useState(courses[0]?.id || "");
  const course = courses.find(row => row.id === selected) || courses[0];
  const versions = (data.versionComparisons || [])
    .filter(row => row.courseId === course?.id)
    .sort((a, b) => a.version - b.version);
  return (
    <>
      <h3>Learning outcomes</h3>
      {data.returningLearners !== undefined && (
        <div className="creator-analytics-metrics">
          <Metric
            id="learning:returning-learners"
            label="Returning learners"
            current={data.returningLearners}
          />
        </div>
      )}
      {courses.length ? (
        <>
          <ChartCard>
            <AnalyticsChart
              title="Course outcomes"
              description="Enrollment and completion counts by course."
              option={barOption(
                courses.map(row => row.title),
                [
                  { name: "Enrollments", values: courses.map(row => row.enrollments) },
                  { name: "Completions", values: courses.map(row => row.completions) }
                ]
              )}
            />
            <div className="creator-analytics-linkrow">
              {courses.map(row => (
                <Link key={row.id} to={`/learning/courses/${row.id}`}>
                  {row.title}
                </Link>
              ))}
            </div>
          </ChartCard>
          <ChartCard>
            <div className="creator-analytics-heading">
              <h3>Course detail</h3>
              <label>
                Course{" "}
                <select value={course.id} onChange={event => setSelected(event.target.value)}>
                  {courses.map(row => (
                    <option key={row.id} value={row.id}>
                      {row.title}
                    </option>
                  ))}
                </select>
              </label>
            </div>
            <div className="creator-analytics-metrics">
              <Metric id="learning:enrollments" label="Enrollments" current={course.enrollments} />
              <Metric id="learning:completions" label="Completions" current={course.completions} />
              <Metric
                id="learning:current-version"
                label="Current version"
                current={course.version}
              />
            </div>
            {course.lessons.length ? (
              <AnalyticsChart
                title="Lesson progression"
                description="Lesson completions in course order."
                height={Math.max(270, course.lessons.length * 38)}
                option={barOption(
                  course.lessons.map(row => row.title),
                  [
                    { name: "Completed", values: course.lessons.map(row => row.completed) },
                    { name: "Started", values: course.lessons.map(row => row.started) }
                  ],
                  true
                )}
              />
            ) : (
              sectionEmpty("No lesson progress for this course yet.")
            )}
            {course.tests.length && hasRecorded(course.tests.map(test => test.attempts)) ? (
              <AnalyticsChart
                title="Test outcomes"
                description="Submitted attempts and pass counts by assessment."
                height={Math.max(270, course.tests.length * 42)}
                option={barOption(
                  course.tests.map((test, index) => test.title || `Assessment ${index + 1}`),
                  [
                    { name: "Passed", values: course.tests.map(test => test.passed) },
                    {
                      name: "Did not pass",
                      values: course.tests.map(test => Math.max(0, test.attempts - test.passed))
                    }
                  ],
                  true,
                  true
                )}
              />
            ) : (
              <p className="small muted">No test attempts yet.</p>
            )}
            {versions.length > 1 &&
            hasRecorded(versions.flatMap(row => [row.enrollments, row.completions])) ? (
              <AnalyticsChart
                title="Course versions"
                description="Enrollments and completions in this range by course version. Learners may appear under different versions."
                option={barOption(
                  versions.map(row => `Version ${row.version}`),
                  [
                    { name: "Enrollments", values: versions.map(row => row.enrollments) },
                    { name: "Completions", values: versions.map(row => row.completions) }
                  ]
                )}
              />
            ) : (
              <p className="small muted">
                {versions.length > 1
                  ? "No version activity in this date range."
                  : "Publish another course version to compare version activity."}
              </p>
            )}
          </ChartCard>
        </>
      ) : (
        sectionEmpty("No course activity in this date range.")
      )}
    </>
  );
}
