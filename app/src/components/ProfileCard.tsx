import type { PublicProfile } from "../lib/api";

interface ProfileCardProps {
  profile: PublicProfile;
  address?: string;
}

export function ProfileCard({ profile, address }: ProfileCardProps) {
  return (
    <div className="bg-zinc-900 rounded-2xl overflow-hidden border border-zinc-800">
      {profile.photoUrl ? (
        <img
          src={profile.photoUrl}
          alt={profile.displayName}
          className="w-full h-64 object-cover"
          onError={(e) => {
            (e.target as HTMLImageElement).style.display = "none";
          }}
        />
      ) : (
        <div className="w-full h-64 bg-zinc-800 flex items-center justify-center">
          <span className="text-6xl text-zinc-600">
            {profile.displayName.charAt(0).toUpperCase()}
          </span>
        </div>
      )}
      <div className="p-4">
        <div className="flex items-baseline gap-2">
          <h2 className="text-xl font-bold">{profile.displayName}</h2>
          <span className="text-zinc-400">{profile.age}</span>
        </div>
        <p className="text-zinc-400 mt-1 text-sm">{profile.bio}</p>
        {address && (
          <p className="text-zinc-600 mt-2 text-xs font-mono truncate">
            {address}
          </p>
        )}
      </div>
    </div>
  );
}
