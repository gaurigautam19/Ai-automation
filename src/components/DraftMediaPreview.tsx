"use client";

import { useEffect, useState } from "react";
import DraftImagePicker from "./DraftImagePicker";

type Props = {
    draftId: number;
    status: string;
    title: string;
    hook: string;
    content: string;
};

type VideoAttachment = {
    videoId: string | null;
    videoUrl: string | null;
};

export default function DraftMediaPreview(props: Props) {

    const [attachment, setAttachment] =
        useState<VideoAttachment | null>(null);

    const [loading, setLoading] = useState(true);

    const [error, setError] = useState("");

    useEffect(() => {

        const controller = new AbortController();

        setLoading(true);
        setError("");
        setAttachment(null);

        async function loadVideo() {

            try {

                const response = await fetch(
                    `/api/drafts/${props.draftId}/video`,
                    {
                        cache: "no-store",
                        signal: controller.signal
                    }
                );

                if (!response.ok) {
                    throw new Error(
                        "Unable to load media attachment"
                    );
                }

                const data = await response.json();

                if (!controller.signal.aborted) {
                    setAttachment(data);
                }

            } catch {

                if (!controller.signal.aborted) {
                    setError(
                        "Unable to retrieve draft media. Please reopen the preview."
                    );
                }

            } finally {

                if (!controller.signal.aborted) {
                    setLoading(false);
                }
            }
        }

        void loadVideo();

        return () => controller.abort();

    }, [props.draftId]);

    if (loading) {
        return (
            <div className="mt-4 border rounded-xl p-4 text-sm text-zinc-500">
                Loading draft media...
            </div>
        );
    }

    if (error) {
        return (
            <div className="mt-4 border border-red-200 bg-red-50 rounded-xl p-4 text-sm text-red-700">
                {error}
            </div>
        );
    }

    if (attachment?.videoUrl) {

        return (
            <div className="mt-4 border border-zinc-200 rounded-xl p-4 space-y-3">

                <div className="flex items-center justify-between">

                    <h3 className="text-sm font-black">
                        Instagram Reel Preview
                    </h3>

                    <span className="text-xs font-bold text-violet-700 bg-violet-100 px-2 py-1 rounded-full">
                        MP4 VIDEO
                    </span>

                </div>

                <div className="flex justify-center bg-black rounded-xl overflow-hidden">

                    <video
                        key={attachment.videoId}
                        src={attachment.videoUrl}
                        controls
                        playsInline
                        preload="metadata"
                        className="w-full max-w-[320px] max-h-[480px] object-contain"
                        onError={() => setError("Video playback failed. Reopen the preview or check the saved MP4 file.")}
                    />

                </div>

                <a
                    href={attachment.videoUrl}
                    download={`reel-${props.draftId}.mp4`}
                    className="block w-full text-center rounded-xl bg-zinc-900 text-white font-bold text-sm py-2.5"
                >
                    Download Reel
                </a>

                <p className="text-xs text-zinc-500">
                    Review the complete video and caption before authorizing Instagram publication.
                </p>

            </div>
        );
    }

    return <DraftImagePicker {...props} />;
}