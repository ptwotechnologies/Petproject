# Persof Platform - Vercel Deployment Script (PowerShell)
# Run this script to prepare and push your code for Vercel deployment

Write-Host "🚀 Persof Platform - Vercel Deployment Script" -ForegroundColor Cyan
Write-Host "==============================================" -ForegroundColor Cyan
Write-Host ""

# Check if git is initialized
if (-not (Test-Path .git)) {
    Write-Host "📦 Initializing git repository..." -ForegroundColor Yellow
    git init
    Write-Host "✅ Git initialized" -ForegroundColor Green
} else {
    Write-Host "✅ Git already initialized" -ForegroundColor Green
}

# Check if remote exists
$remotes = git remote
if ($remotes -notcontains "origin") {
    Write-Host ""
    Write-Host "❌ No git remote found!" -ForegroundColor Red
    Write-Host "Please add your GitHub repository:" -ForegroundColor Yellow
    Write-Host "   git remote add origin <your-github-url>" -ForegroundColor White
    Write-Host ""
    exit 1
}

Write-Host ""
Write-Host "📝 Checking for changes..." -ForegroundColor Yellow
git add .

# Check if there are changes to commit
$status = git status --porcelain
if ($status) {
    Write-Host "💾 Committing changes..." -ForegroundColor Yellow
    $timestamp = Get-Date -Format "yyyy-MM-dd HH:mm:ss"
    git commit -m "Deploy: $timestamp"
    Write-Host "✅ Changes committed" -ForegroundColor Green
} else {
    Write-Host "✅ No changes to commit" -ForegroundColor Green
}

Write-Host ""
Write-Host "⬆️  Pushing to GitHub..." -ForegroundColor Yellow
git push

Write-Host ""
Write-Host "✅ Code pushed successfully!" -ForegroundColor Green
Write-Host ""
Write-Host "📋 Next steps:" -ForegroundColor Cyan
Write-Host "1. Go to https://vercel.com" -ForegroundColor White
Write-Host "2. Import your repository" -ForegroundColor White
Write-Host "3. Add environment variables:" -ForegroundColor White
Write-Host "   - MONGODB_URI" -ForegroundColor Yellow
Write-Host "   - JWT_SECRET" -ForegroundColor Yellow
Write-Host "   - MONGODB_DB" -ForegroundColor Yellow
Write-Host "4. Deploy!" -ForegroundColor White
Write-Host ""
Write-Host "🎉 Your project is ready for Vercel!" -ForegroundColor Green
