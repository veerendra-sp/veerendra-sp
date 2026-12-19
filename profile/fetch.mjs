import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const configPath = path.join(__dirname, "config.json");
const dataDir = path.join(__dirname, "data");
const outPath = path.join(dataDir, "github.json");

const config = JSON.parse(fs.readFileSync(configPath, "utf8"));
const username = config.username;
const token = process.env.GITHUB_TOKEN;

if (!token) {
  console.log(
    "No GITHUB_TOKEN found in environment. Skipping fetch (render.mjs will use sample data)."
  );
  process.exit(0);
}

const query = `
  query($login: String!) {
    user(login: $login) {
      login
      followers {
        totalCount
      }
      pullRequests {
        totalCount
      }
      issues {
        totalCount
      }
      contributionsCollection {
        totalCommitContributions
        restrictedContributionsCount
        totalPullRequestContributions
        totalIssueContributions
        totalRepositoryContributions
        contributionCalendar {
          totalContributions
          weeks {
            contributionDays {
              date
              contributionCount
              contributionLevel
            }
          }
        }
      }
      repositories(first: 100, ownerAffiliations: OWNER, isFork: false, privacy: PUBLIC) {
        totalCount
        nodes {
          name
          stargazerCount
          languages(first: 10, orderBy: { field: SIZE, direction: DESC }) {
            edges {
              size
              node {
                name
                color
              }
            }
          }
        }
      }
    }
  }
`;

async function main() {
  const res = await fetch("https://api.github.com/graphql", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
      "User-Agent": `${username}-profile-cards`,
    },
    body: JSON.stringify({ query, variables: { login: username } }),
  });

  if (!res.ok) {
    const body = await res.text();
    throw new Error(`GitHub GraphQL error ${res.status}: ${body}`);
  }

  const json = await res.json();
  if (json.errors) {
    throw new Error(`GitHub GraphQL errors: ${JSON.stringify(json.errors)}`);
  }

  const user = json.data?.user;
  if (!user) {
    throw new Error(`GitHub user '${username}' not found.`);
  }

  const cc = user.contributionsCollection;
  const calendar = cc.contributionCalendar;
  const days = calendar.weeks.flatMap((w) => w.contributionDays);

  let totalStars = 0;
  const langMap = new Map();

  for (const repo of user.repositories.nodes) {
    totalStars += repo.stargazerCount || 0;
    for (const edge of repo.languages?.edges || []) {
      const prev = langMap.get(edge.node.name) || {
        name: edge.node.name,
        color: edge.node.color || "#58A6FF",
        size: 0,
      };
      prev.size += edge.size;
      langMap.set(edge.node.name, prev);
    }
  }

  const languages = [...langMap.values()].sort((a, b) => b.size - a.size);

  const output = {
    fetchedAt: new Date().toISOString(),
    username: user.login,
    followers: user.followers.totalCount,
    stats: {
      commits:
        (cc.totalCommitContributions || 0) +
        (cc.restrictedContributionsCount || 0),
      prs: Math.max(
        user.pullRequests.totalCount || 0,
        cc.totalPullRequestContributions || 0
      ),
      issues: Math.max(
        user.issues.totalCount || 0,
        cc.totalIssueContributions || 0
      ),
      stars: totalStars,
      repos: user.repositories.totalCount || 0,
    },
    calendar: {
      totalContributions: calendar.totalContributions,
      weeks: calendar.weeks,
      days,
    },
    languages,
  };

  fs.mkdirSync(dataDir, { recursive: true });
  fs.writeFileSync(outPath, JSON.stringify(output, null, 2));
  console.log(`Saved GitHub data for ${username} to ${outPath}`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
