import { NextRequest, NextResponse } from 'next/server';
import { createServerSupabaseClient } from '@/lib/supabase-server';
import { createAdminClient } from '@/lib/supabase-admin';
import { areAllImagesDone } from '@/lib/article-state-machine';

export async function POST(request: NextRequest) {
  const supabase = await createServerSupabaseClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const admin = createAdminClient();
  const { data: profile } = await admin.from('users').select('role').eq('id', user.id).single();
  if (!['admin', 'editor'].includes(profile?.role || '')) return NextResponse.json({ error: 'Forbidden' }, { status: 403 });

  const formData = await request.formData();
  const file = formData.get('file') as File | null;
  const articleId = formData.get('articleId') as string;
  const imageIndex = parseInt(formData.get('imageIndex') as string);

  if (!file || !articleId || isNaN(imageIndex)) {
    return NextResponse.json({ error: 'file, articleId, and imageIndex required' }, { status: 400 });
  }

  // Validate file type
  if (!file.type.startsWith('image/')) {
    return NextResponse.json({ error: 'Only image files accepted' }, { status: 400 });
  }

  // Max 5MB
  if (file.size > 5 * 1024 * 1024) {
    return NextResponse.json({ error: 'File too large (max 5MB)' }, { status: 400 });
  }

  const ext = file.name.split('.').pop() || 'png';
  const fileName = `articles/${articleId}/screenshot-${imageIndex}-${Date.now()}.${ext}`;

  const arrayBuffer = await file.arrayBuffer();
  const { data: uploadData, error: uploadErr } = await admin.storage
    .from('images')
    .upload(fileName, arrayBuffer, { contentType: file.type, upsert: true });

  if (uploadErr) {
    return NextResponse.json({ error: `Upload failed: ${uploadErr.message}` }, { status: 500 });
  }

  const { data: publicUrl } = admin.storage.from('images').getPublicUrl(uploadData.path);
  const imageUrl = publicUrl.publicUrl;

  // Update article images array
  const { data: article } = await admin.from('articles').select('images, image_requests, status').eq('id', articleId).single();

  interface ImageEntry {
    index: number;
    type: string;
    url: string | null;
    svg: string | null;
    alt: string;
    status: string;
  }

  const images: ImageEntry[] = (article?.images as ImageEntry[]) || [];
  const imageRequests = (article?.image_requests as { type: string; alt: string }[]) || [];

  // Find and update the image at this index
  const existingIdx = images.findIndex(img => img.index === imageIndex);
  const reqData = imageRequests[imageIndex] || { type: 'screenshot', alt: '' };

  const updatedImage: ImageEntry = {
    index: imageIndex,
    type: reqData.type,
    url: imageUrl,
    svg: null,
    alt: reqData.alt || file.name,
    status: 'done',
  };

  if (existingIdx >= 0) {
    images[existingIdx] = updatedImage;
  } else {
    images.push(updatedImage);
  }

  // Check if all images complete → auto-transition pending_images → review
  const allDone = areAllImagesDone(imageRequests, images);
  const newStatus = allDone && article?.status === 'pending_images' ? 'review' : article?.status;

  await admin.from('articles').update({
    images,
    status: newStatus,
    updated_at: new Date().toISOString(),
  }).eq('id', articleId);

  return NextResponse.json({ url: imageUrl, allDone, status: newStatus });
}
