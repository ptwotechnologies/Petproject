# Persof Platform

A social platform for pet owners with funding, resources, and investor connections.

## 🚀 Features

- User authentication (login/register)
- Pet profiles with photos and videos
- Friend connections
- Real-time encrypted chat
- Community groups
- Market and store features
- MongoDB database integration

## 📁 Project Structure

```
├── assets/              # Static assets (CSS, JS, images, fonts)
├── server/             # Backend API (Express + MongoDB)
│   ├── index.js       # Main server file
│   ├── package.json   # Server dependencies
│   └── .env          # Environment variables (not in git)
├── *.html             # Frontend HTML pages
├── vercel.json        # Vercel deployment config
└── package.json       # Root package.json
```

## 🛠️ Local Development

### Prerequisites
- Node.js (v18 or higher)
- MongoDB Atlas account
- npm or yarn

### Installation

1. Clone the repository:
```bash
git clone <your-repo-url>
cd html
```

2. Install dependencies:
```bash
npm install
cd server
npm install
cd ..
```

3. Set up environment variables in `server/.env`:
```env
MONGODB_URI=mongodb+srv://username:password@cluster.mongodb.net/teamhost?retryWrites=true&w=majority
JWT_SECRET=your_secret_key_here
MONGODB_DB=teamhost
PORT=5050
```

4. Start the development server:
```bash
cd server
npm run dev
```

5. Open your browser:
```
http://localhost:5050
```

## 🌐 Vercel Deployment

### Step 1: Prepare Your Repository

Make sure your code is pushed to GitHub, GitLab, or Bitbucket.

### Step 2: Deploy to Vercel

1. Go to [vercel.com](https://vercel.com) and sign in
2. Click "Add New Project"
3. Import your Git repository
4. Vercel will auto-detect the configuration from `vercel.json`
5. Click "Deploy"

### Step 3: Configure Environment Variables

In Vercel dashboard:

1. Go to your project → Settings → Environment Variables
2. Add these variables:

```
MONGODB_URI = mongodb+srv://username:password@cluster.mongodb.net/teamhost?retryWrites=true&w=majority
JWT_SECRET = your_secret_key_here
MONGODB_DB = teamhost
```

**Important:** Use Vercel's environment variable encryption:
- Store `MONGODB_URI` as a secret: `@mongodb_uri`
- Store `JWT_SECRET` as a secret: `@jwt_secret`

### Step 4: Redeploy

After adding environment variables, trigger a new deployment.

## 📝 Environment Variables

| Variable | Description | Required |
|----------|-------------|----------|
| `MONGODB_URI` | MongoDB Atlas connection string | Yes |
| `JWT_SECRET` | Secret key for JWT tokens | Yes |
| `MONGODB_DB` | Database name (default: teamhost) | Yes |
| `PORT` | Server port (default: 5050, not needed on Vercel) | No |

## 🔧 API Endpoints

### Authentication
- `POST /api/auth/register` - Register new user
- `POST /api/auth/login` - Login user
- `GET /api/auth/me` - Get current user

### Profile
- `GET /api/profile` - Get user profile
- `PATCH /api/profile` - Update profile

### Friends
- `GET /api/friends` - Get friends list
- `POST /api/friend-requests` - Send friend request
- `GET /api/friend-requests` - Get friend requests
- `POST /api/friend-requests/:id/accept` - Accept request
- `DELETE /api/friend-requests/:id` - Reject request

### Chats
- `GET /api/chats/:threadId` - Get chat messages
- `POST /api/chats/:threadId/messages` - Send message

### Groups/Communities
- `GET /api/groups` - Get all groups
- `GET /api/groups/my` - Get user's groups
- `POST /api/groups` - Create group
- `POST /api/groups/:id/join` - Join group
- `POST /api/groups/:id/leave` - Leave group

## 🎨 Frontend Pages

- `01_login-in.html` - Login page
- `02_register.html` - Registration page
- `03_home.html` - Home/feed page
- `04_profile.html` - User profile
- `06_chats.html` - Chat interface
- `07_friends.html` - Friends management
- `08_wallet.html` - Wallet/payments
- `09_games-store.html` - Games store
- `11_market.html` - Marketplace
- `13_community.html` - Community groups
- And more...

## 🔒 Security

- Passwords are hashed using bcrypt
- JWT tokens for authentication
- Environment variables for sensitive data
- CORS enabled for API access
- MongoDB connection with TLS

## 🐛 Troubleshooting

### MongoDB Connection Issues
- Check your MongoDB Atlas IP whitelist (allow 0.0.0.0/0 for Vercel)
- Verify connection string format
- Ensure database user has correct permissions

### Vercel Deployment Issues
- Check build logs in Vercel dashboard
- Verify environment variables are set correctly
- Ensure `vercel.json` is in root directory

### API Not Working
- Check browser console for errors
- Verify API base URL in `assets/js/api.js`
- Check that server is running (locally) or deployed (production)

## 📦 Dependencies

### Frontend
- Poppins font (Google Fonts)
- UIKit CSS framework
- Custom CSS for styling

### Backend
- Express.js - Web framework
- MongoDB - Database
- bcryptjs - Password hashing
- jsonwebtoken - JWT authentication
- cors - CORS middleware
- dotenv - Environment variables

## 📄 License

© Persof Technologies LLP

## 🤝 Support

For issues and questions, please contact the development team.

---

**Built with ❤️ using Node.js, Express, and MongoDB**
