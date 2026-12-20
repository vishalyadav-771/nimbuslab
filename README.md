# ☁️ NimbusLab – Cloud Infrastructure & Virtual Machine Management

**NimbusLab** is a cloud infrastructure management and virtual machine resource allocation simulation platform. It provides a dashboard to monitor physical host resources, create and manage virtual machines, allocate CPU and RAM, and estimate infrastructure costs using configurable placement policies.

The project demonstrates fundamental concepts of cloud computing, virtualization, resource management, REST APIs, and database integration.

## 🌐 Live Demo

- **Frontend:** https://nimbuslab-hazel.vercel.app
- **Backend:** https://nimbuslab-86y0.onrender.com
- **Health Check:** https://nimbuslab-86y0.onrender.com/health
- **GitHub Repository:** https://github.com/vishalyadav-771/nimbuslab

## 🎯 Problem Statement

Cloud infrastructure requires efficient management of physical resources such as CPU and RAM. Poor resource allocation can lead to resource wastage, overloading, and inefficient infrastructure utilization.

NimbusLab addresses this problem by providing a centralized dashboard for physical host monitoring and virtual machine resource allocation using placement algorithms.

## ✨ Key Features

- **Physical Host Management:** Monitor four physical hosts.
- **Virtual Machine Creation:** Configure VM name, CPU, RAM, and operating system.
- **Resource Allocation:** Allocate available CPU and RAM to virtual machines.
- **Placement Policies:** Best-Fit as the default policy, with First-Fit as an alternative.
- **Resource Monitoring:** Track CPU and RAM utilization.
- **OS Images:** Ubuntu 24.04 LTS, Debian 12, Alpine Linux 3.19, and Windows Server 2022.
- **Cost Estimation:** Calculate estimated infrastructure costs based on CPU and RAM usage.
- **Database Integration:** Store and retrieve application data using MongoDB Atlas.
- **Cloud Deployment:** Access the application through publicly hosted frontend and backend services.

## 🛠️ Technology Stack

| Layer | Technology |
|---|---|
| Frontend | React.js |
| Build Tool | Vite |
| Backend | Node.js |
| Backend Framework | Express.js |
| Database | MongoDB Atlas |
| Database ODM | Mongoose |
| Frontend Hosting | Vercel |
| Backend Hosting | Render |
| Version Control | Git and GitHub |

## 🏗️ System Architecture

```text
             USER / BROWSER
                    |
                    v
          REACT + VITE FRONTEND
               (VERCEL)
                    |
                    | REST API
                    v
          NODE.JS + EXPRESS
               (RENDER)
                    |
                    | Mongoose
                    v
             MONGODB ATLAS
                DATABASE
```

### Architecture Description

1. The user interacts with the React frontend through a web browser.
2. The frontend sends API requests to the Express backend.
3. The backend processes requests and handles resource allocation logic.
4. MongoDB Atlas stores and retrieves application data.
5. The backend returns responses to the frontend for dashboard updates.

## 🖥️ System Configuration

The application uses the following simulated infrastructure configuration:

| Parameter | Configuration |
|---|---:|
| Physical Hosts | 4 |
| CPU Cores per Host | 16 |
| CPU Overcommit Ratio | 1.5 |
| Allocatable vCPU per Host | 24 |
| RAM per Host | 32 GB |
| Total Allocatable vCPU | 96 |
| Total RAM | 128 GB |
| Default Placement Policy | Best-Fit |
| Alternative Policy | First-Fit |

### Cost Estimation

| Resource | Estimated Rate |
|---|---:|
| vCPU | ₹3 per vCPU-hour |
| RAM | ₹0.50 per GB-hour |

*These are simulated billing rates for academic demonstration purposes, not actual cloud provider charges.*

## 🚀 Installation and Setup

### Prerequisites

- Node.js and npm
- MongoDB Atlas account (Free M0 tier)
- Git
- Visual Studio Code

### 1. Clone the Repository

```bash
git clone https://github.com/vishalyadav-771/nimbuslab.git
cd nimbuslab
```

### 2. Backend Setup

```bash
cd backend
npm install
```

Create a `.env` file inside the backend directory:

```env
PORT=5000
MONGODB_URI=your_mongodb_connection_string
NODE_ENV=development
```

Start the backend:

```bash
npm run dev
```

The backend runs locally at:

```text
http://localhost:5000
```

### 3. Frontend Setup

Open another terminal:

```bash
cd frontend
npm install
```

Create a `.env` file inside the frontend directory:

```env
VITE_API_URL=http://localhost:5000
```

Start the frontend:

```bash
npm run dev
```

The frontend runs locally at:

```text
http://localhost:5173
```

## 🔐 Environment Variables

| Variable | Description |
|---|---|
| MONGODB_URI | MongoDB Atlas connection string |
| PORT | Backend server port |
| NODE_ENV | Application environment |
| VITE_API_URL | Backend API base URL |

**Security:** Never upload `.env` files, database passwords, or secret credentials to GitHub.

## ☁️ Deployment

NimbusLab is deployed using free-tier hosting services.

### Frontend – Vercel
- Platform: Vercel Hobby
- Framework: Vite
- Root Directory: `frontend`
- Build Command: `npm run build`
- Output Directory: `dist`

### Backend – Render
- Platform: Render Free
- Runtime: Node.js
- Root Directory: `backend`
- Build Command: `npm install`
- Start Command: `npm start`

### Database – MongoDB Atlas
- Database: MongoDB Atlas
- Cluster: Free M0
- Connection: Backend through environment variables

## 🧪 Testing

The following areas should be tested:

- Backend health endpoint.
- MongoDB database connectivity.
- Database insertion and retrieval.
- Physical host resource monitoring.
- Virtual machine creation.
- CPU and RAM allocation.
- Best-Fit and First-Fit placement policies.
- Resource limit validation.
- VM lifecycle operations.
- Data persistence after page refresh.

## 💰 Zero-Cost Development Policy

This project follows the academic zero-cost policy.

- Vercel Hobby for frontend hosting.
- Render Free for backend hosting.
- MongoDB Atlas Free M0 for database hosting.
- GitHub for source code management.
- No paid upgrades or pay-as-you-go services.

No actual cloud infrastructure charges are generated by the simulated billing calculations.

## 🔮 Future Enhancements

- Advanced resource scheduling algorithms.
- Real-time infrastructure monitoring.
- User authentication and role-based access control.
- VM migration and load balancing.
- Detailed resource utilization analytics.
- Improved infrastructure event logging.

## 👨‍💻 Author

**Vishal Yadav**

B.Tech – Computer Science and Engineering  
ABES Engineering College

GitHub: https://github.com/vishalyadav-771

## 📜 Disclaimer

NimbusLab is an academic cloud computing project developed for educational and demonstration purposes. Its physical host and virtual machine resource allocation functionality represents a software simulation and does not provision actual physical servers or hypervisor-based virtual machines.

---

**Developed as an academic project using React, Node.js, Express, and MongoDB Atlas.**
