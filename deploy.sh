#!/bin/bash
# Quick deployment script for Vercel

echo "🚀 Persof Platform - Vercel Deployment Script"
echo "=============================================="
echo ""

# Check if git is initialized
if [ ! -d .git ]; then
    echo "📦 Initializing git repository..."
    git init
    echo "✅ Git initialized"
else
    echo "✅ Git already initialized"
fi

# Check if remote exists
if ! git remote | grep -q origin; then
    echo ""
    echo "❌ No git remote found!"
    echo "Please add your GitHub repository:"
    echo "   git remote add origin <your-github-url>"
    echo ""
    exit 1
fi

echo ""
echo "📝 Checking for changes..."
git add .

# Check if there are changes to commit
if git diff-index --quiet HEAD --; then
    echo "✅ No changes to commit"
else
    echo "💾 Committing changes..."
    git commit -m "Deploy: $(date +%Y-%m-%d\ %H:%M:%S)"
    echo "✅ Changes committed"
fi

echo ""
echo "⬆️  Pushing to GitHub..."
git push

echo ""
echo "✅ Code pushed successfully!"
echo ""
echo "📋 Next steps:"
echo "1. Go to https://vercel.com"
echo "2. Import your repository"
echo "3. Add environment variables:"
echo "   - MONGODB_URI"
echo "   - JWT_SECRET"
echo "   - MONGODB_DB"
echo "4. Deploy!"
echo ""
echo "🎉 Your project is ready for Vercel!"
