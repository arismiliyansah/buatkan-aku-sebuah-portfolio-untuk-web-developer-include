import { DurableObject } from "cloudflare:workers";
import { Hono } from "hono";

export class App extends DurableObject {
  private app = new Hono();

  constructor(state: DurableObjectState, env: any) {
    super(state, env);
    
    // Initialize Database
    this.ctx.storage.sql.exec(`
      CREATE TABLE IF NOT EXISTS portfolio_data (
        key TEXT PRIMARY KEY,
        value TEXT
      )
    `);

    // Seed initial data if empty
    const exists = this.ctx.storage.sql.exec(`SELECT key FROM portfolio_data WHERE key = 'profile'`).toArray();
    if (exists.length === 0) {
      const initialProfile = JSON.stringify({
        name: "John Doe",
        title: "Full Stack Web Developer",
        bio: "I build beautiful and functional web applications using modern technologies.",
        email: "john@example.com",
        github: "https://github.com",
        linkedin: "https://linkedin.com"
      });
      const initialProjects = JSON.stringify([
        { id: 1, title: "E-commerce Platform", description: "A full-featured online store built with React and Node.js.", tech: ["React", "Node.js", "MongoDB"], link: "#" },
        { id: 2, title: "Weather App", description: "Real-time weather tracking with location-based forecasts.", tech: ["JavaScript", "OpenWeather API"], link: "#" }
      ]);
      const initialSkills = JSON.stringify(["React", "TypeScript", "Node.js", "Tailwind CSS", "PostgreSQL"]);

      this.ctx.storage.sql.exec(`INSERT INTO portfolio_data (key, value) VALUES ('profile', ?)`, initialProfile);
      this.ctx.storage.sql.exec(`INSERT INTO portfolio_data (key, value) VALUES ('projects', ?)`, initialProjects);
      this.ctx.storage.sql.exec(`INSERT INTO portfolio_data (key, value) VALUES ('skills', ?)`, initialSkills);
    }

    this.setupRoutes();
  }

  private setupRoutes() {
    this.app.get("/api/data", (c) => {
      const rows = this.ctx.storage.sql.exec(`SELECT key, value FROM portfolio_data`).toArray();
      const data = rows.reduce((acc: any, row: any) => {
        acc[row.key] = JSON.parse(row.value);
        return acc;
      }, {});
      return c.json(data);
    });

    this.app.post("/api/update", async (c) => {
      const body = await c.req.json();
      const { key, value } = body;
      
      if (!key || value === undefined) {
        return c.json({ error: "Missing key or value" }, 400);
      }

      this.ctx.storage.sql.exec(
        `INSERT INTO portfolio_data (key, value) VALUES (?, ?) 
         ON CONFLICT(key) DO UPDATE SET value = excluded.value`,
        key, JSON.stringify(value)
      );

      return c.json({ success: true });
    });
  }

  async fetch(request: Request) {
    return this.app.fetch(request);
  }
}
