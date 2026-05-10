import { useState, useRef } from 'react'
import { useNavigate } from 'react-router-dom'
import { Settings as SettingsIcon, Shield, Award, Camera, Loader2 } from 'lucide-react'
import PageLayout from '../components/layout/PageLayout'
import LevelBar from '../components/dashboard/LevelBar'
import BadgeShowcase from '../components/profile/BadgeShowcase'
import StatsGrid from '../components/profile/StatsGrid'
import FlameIcon from '../components/shared/FlameIcon'
import { useProfile } from '../contexts/ProfileContext'
import { useAuth } from '../contexts/AuthContext'
import { supabase } from '../supabaseClient'
import { formatNumber } from '../utils/formatters'

export default function Profile() {
  const { profile, levelInfo, loading, updateProfile } = useProfile()
  const { user } = useAuth()
  const navigate = useNavigate()
  const fileInputRef = useRef(null)
  const [uploading, setUploading] = useState(false)

  if (loading || !profile) {
    return (
      <PageLayout title="Profile">
        <div className="animate-pulse space-y-4">
          <div className="h-24 bg-surface rounded-2xl" />
          <div className="h-32 bg-surface rounded-2xl" />
        </div>
      </PageLayout>
    )
  }

  async function handleAvatarUpload(e) {
    const file = e.target.files?.[0]
    if (!file) return
    // Validate file type and size (max 5MB)
    const validTypes = ['image/jpeg', 'image/png', 'image/webp', 'image/gif']
    if (!validTypes.includes(file.type)) return
    if (file.size > 5 * 1024 * 1024) return
    setUploading(true)
    try {
      const ext = file.name.split('.').pop()
      const path = `${user.id}/avatar.${ext}`
      // Delete existing avatar first (no UPDATE policy on storage), then upload
      await supabase.storage.from('avatars').remove([path])
      const { error: uploadError } = await supabase.storage
        .from('avatars')
        .upload(path, file)
      if (uploadError) throw uploadError
      const { data: { publicUrl } } = supabase.storage
        .from('avatars')
        .getPublicUrl(path)
      // Append cache-buster so the browser reloads the new image
      await updateProfile({ avatar_url: publicUrl + '?t=' + Date.now() })
    } catch (err) {
      console.error('Avatar upload failed:', err)
    } finally {
      setUploading(false)
    }
  }

  return (
    <PageLayout title="Profile">
      {/* Avatar + name */}
      <div className="flex items-center gap-4 mb-4">
        <button
          onClick={() => fileInputRef.current?.click()}
          disabled={uploading}
          className="relative"
        >
          {profile.avatar_url ? (
            <img
              src={profile.avatar_url}
              alt={profile.display_name || profile.username}
              className="w-16 h-16 rounded-full object-cover"
            />
          ) : (
            <div className="w-16 h-16 rounded-full bg-primary/20 flex items-center justify-center text-2xl font-bold text-primary">
              {(profile.display_name || profile.username).charAt(0).toUpperCase()}
            </div>
          )}
          <div className="absolute bottom-0 right-0 w-6 h-6 bg-primary rounded-full flex items-center justify-center">
            {uploading ? (
              <Loader2 className="w-3 h-3 text-white animate-spin" />
            ) : (
              <Camera className="w-3 h-3 text-white" />
            )}
          </div>
          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            onChange={handleAvatarUpload}
            className="hidden"
          />
        </button>
        <div className="flex-1">
          <h2 className="text-xl font-bold text-text">
            {profile.display_name || profile.username}
          </h2>
          <p className="text-sm text-text-muted">@{profile.username}</p>
        </div>
      </div>

      <LevelBar levelInfo={levelInfo} />

      {/* Quick stats */}
      <div className="grid grid-cols-3 gap-3 mb-4">
        <div className="bg-surface rounded-xl p-3 text-center">
          <div className="flex items-center justify-center gap-1">
            <p className="text-lg font-bold text-text">{profile.daily_streak}</p>
            <FlameIcon streak={profile.daily_streak} size="sm" />
          </div>
          <p className="text-xs text-text-muted">Day Streak</p>
        </div>
        <div className="bg-surface rounded-xl p-3 text-center">
          <p className="text-lg font-bold text-text">{formatNumber(profile.total_xp)}</p>
          <p className="text-xs text-text-muted">Total XP</p>
        </div>
        <div className="bg-surface rounded-xl p-3 text-center">
          <p className="text-lg font-bold text-text">{profile.longest_streak}</p>
          <p className="text-xs text-text-muted">Best Streak</p>
        </div>
      </div>

      {/* Badge Showcase */}
      <div className="mb-4">
        <BadgeShowcase userId={profile.id} pinnedBadgeIds={profile.pinned_badges} editable />
      </div>

      {/* Stats Grid */}
      <StatsGrid userId={profile.id} />

      {/* Action buttons */}
      <div className="space-y-2">
        <button
          onClick={() => navigate('/achievements')}
          className="w-full flex items-center gap-3 bg-surface rounded-xl px-4 py-3 text-left"
        >
          <Award className="w-5 h-5 text-accent" />
          <span className="text-sm font-medium text-text">Achievements</span>
        </button>
        {profile.is_admin && (
          <button
            onClick={() => navigate('/admin')}
            className="w-full flex items-center gap-3 bg-surface rounded-xl px-4 py-3 text-left"
          >
            <Shield className="w-5 h-5 text-accent" />
            <span className="text-sm font-medium text-text">Admin Panel</span>
          </button>
        )}
        <button
          onClick={() => navigate('/settings')}
          className="w-full flex items-center gap-3 bg-surface rounded-xl px-4 py-3 text-left"
        >
          <SettingsIcon className="w-5 h-5 text-text-muted" />
          <span className="text-sm font-medium text-text">Settings</span>
        </button>
      </div>
    </PageLayout>
  )
}
