
flowchart TD
    A["User / Web Browser"] --> B["React + Vite Frontend"]
    B -->|"REST API / JSON"| C["Node.js + Express Backend"]

    C --> D["Resource Allocation Engine"]
    D --> E["Best-Fit / First-Fit"]
    E --> F["CPU and RAM Validation"]

    C <-->|"Mongoose"| G[("MongoDB Atlas")]

    B --- H["Vercel Hobby"]
    C --- I["Render Free"]
    G --- J["MongoDB Atlas M0"]

    F --> C
