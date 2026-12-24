import type { AgentTool } from '@earendil-works/pi-agent-core';
import { type TSchema, Type } from '@earendil-works/pi-ai';
import { guessMimeType } from './attachments';
import { getAgentConfig } from './config';
import type { EditorMutationBridge } from './editor-mutations';
import { buildUseSkillTool, enabledSkillDefinitions, USE_SKILL_TOOL_ID } from './skill-registry';
import { DEFAULT_STORAGE_PREFIX } from './storage';
import type { AgentToolBuildContext, AgentToolDescriptor, AgentToolGroup } from './types';

function textBlocks(...texts: string[]) {
  return {
    content: texts.filter(t => t !== '').map(text => ({ type: 'text' as const, text })),
    details: {},
  };
}

/**
 * Resolve the browser's Origin Private File System root. This is the `<opfs>`
 * prefix every artifact namespace folder hangs off; the host never picks a
 * folder — the agent only ever works inside OPFS.
 */
export async function getOpfsRoot(): Promise<FileSystemDirectoryHandle | null> {
  const storage = typeof navigator !== 'undefined' ? navigator.storage : undefined;
  if (storage?.getDirectory === undefined) {
    return null;
  }
  try {
    return await storage.getDirectory();
  } catch {
    return null;
  }
}

interface ToolRequirements {
  opfs?: boolean;
}

/**
 * Wrap a tool factory in a registry descriptor. The metadata (id/label/
 * description) is read from a probe build at module load; only the descriptor's
 * `build` ever runs against a real filesystem.
 */
function defineTool<S extends TSchema>(
  group: AgentToolGroup,
  requires: ToolRequirements,
  factory: (ctx: AgentToolBuildContext) => AgentTool<S>,
): AgentToolDescriptor {
  const probe = factory({});
  return {
    id: probe.name,
    name: probe.name,
    label: probe.label,
    description: probe.description,
    group,
    requiresOpfs: requires.opfs,
    namespace: (probe as AgentTool<S> & { namespace?: string }).namespace,
    build: factory as (ctx: AgentToolBuildContext) => AgentTool<any>,
  };
}

function opfsSegments(path: string | undefined): string[] {
  if (path === undefined) {
    return [];
  }
  return path
    .split('/')
    .map(segment => segment.trim())
    .filter(segment => segment !== '' && segment !== '.');
}

async function resolveOpfsDir(
  handle: FileSystemDirectoryHandle,
  namespace: string,
  segments: string[],
  create: boolean,
): Promise<FileSystemDirectoryHandle> {
  // The first hop is the per-agent namespace folder.
  let dir: FileSystemDirectoryHandle = await handle.getDirectoryHandle(namespace, { create });
  for (const segment of segments) {
    dir = await dir.getDirectoryHandle(segment, { create });
  }
  return dir;
}

export interface OpfsStats {
  files: number;
  bytes: number;
}

async function collectOpfsStats(dir: FileSystemDirectoryHandle): Promise<OpfsStats> {
  let files = 0;
  let bytes = 0;
  for await (const [, entry] of dir) {
    if (entry.kind === 'directory') {
      const nested = await collectOpfsStats(entry);
      files += nested.files;
      bytes += nested.bytes;
      continue;
    }
    const file = await entry.getFile();
    files += 1;
    bytes += file.size;
  }
  return { files, bytes };
}

/** Count files and bytes under an agent artifact namespace. */
export async function getOpfsStats(
  handle: FileSystemDirectoryHandle | null | undefined,
  namespace: string,
): Promise<OpfsStats> {
  const root = handle !== undefined && handle !== null ? handle : await getOpfsRoot();
  if (root === null) {
    return { files: 0, bytes: 0 };
  }
  try {
    const dir = await root.getDirectoryHandle(namespace, { create: false });
    return await collectOpfsStats(dir);
  } catch {
    return { files: 0, bytes: 0 };
  }
}

export interface OpfsEntry {
  name: string;
  kind: 'file' | 'directory';
  size?: number;
}

/** List directory entries under an agent artifact namespace. */
export async function listOpfsEntries(
  handle: FileSystemDirectoryHandle | null | undefined,
  namespace: string,
  path: string[],
): Promise<OpfsEntry[]> {
  const root = handle !== undefined && handle !== null ? handle : await getOpfsRoot();
  if (root === null) {
    return [];
  }
  let dir: FileSystemDirectoryHandle;
  try {
    dir = await resolveOpfsDir(root, namespace, path, false);
  } catch {
    return [];
  }
  const entries: OpfsEntry[] = [];
  for await (const [name, entry] of dir) {
    const kind = entry.kind === 'directory' ? ('directory' as const) : ('file' as const);
    let size: number | undefined;
    if (kind === 'file') {
      size = (await (entry as FileSystemFileHandle).getFile()).size;
    }
    entries.push({ name, kind, size });
  }
  return entries;
}

/**
 * The built-in OPFS (Origin Private File System) tool set. Returns descriptors
 * for one per-agent namespace folder under the browser's Origin Private File
 * System root — the tools work inside `<opfs>/<id>/` and create the folder when
 * it does not exist yet. Hosts install them by passing the result as
 * `extraDescriptors`.
 */
export function getArtifactTools(id: string): AgentToolDescriptor[] {
  return [
    defineTool('artifacts', { opfs: true }, ctx => ({
      name: 'artifact_list',
      namespace: id,
      label: 'List artifacts',
      description: `List the files and folders in the agent artifact store (Origin Private File System) under "${id}". Paths are relative to the agent artifact root.`,
      parameters: Type.Object({
        path: Type.Optional(
          Type.String({
            description:
              'Directory to list, relative to the agent artifact root. Defaults to the root.',
          }),
        ),
      }),
      execute: async (_toolCallId, args) => {
        const handle = ctx.opfs ?? (await getOpfsRoot());
        if (handle === undefined || handle === null) {
          throw new Error(
            'No artifact store is available — no Origin Private File System directory was found.',
          );
        }
        const segments = opfsSegments((args as { path?: string }).path);
        const dir = await resolveOpfsDir(handle, id, segments, true);
        const lines: string[] = [];
        for await (const [name, entry] of dir) {
          lines.push(entry.kind === 'directory' ? `${name}/` : name);
        }
        return textBlocks(lines.length > 0 ? lines.join('\n') : '(empty)');
      },
    })),

    defineTool('artifacts', { opfs: true }, ctx => ({
      name: 'artifact_read',
      namespace: id,
      label: 'Read artifact',
      description: `Read a text file from the agent artifact store (Origin Private File System) under "${id}". Paths are relative to the agent artifact root.`,
      parameters: Type.Object({
        path: Type.String({
          description: 'File path, relative to the agent artifact root.',
        }),
      }),
      execute: async (_toolCallId, args) => {
        const handle = ctx.opfs ?? (await getOpfsRoot());
        if (handle === undefined || handle === null) {
          throw new Error(
            'No artifact store is available — no Origin Private File System directory was found.',
          );
        }
        const segments = opfsSegments((args as { path: string }).path);
        if (segments.length === 0) {
          throw new Error('A file path is required.');
        }
        const file = await (
          await resolveOpfsDir(handle, id, segments.slice(0, -1), true)
        ).getFileHandle(segments[segments.length - 1]);
        const content = await (await file.getFile()).text();
        return textBlocks(content || '(empty)');
      },
    })),

    defineTool('artifacts', { opfs: true }, ctx => ({
      name: 'artifact_write',
      namespace: id,
      label: 'Write artifact',
      description: `Write (create or overwrite) a text file in the agent artifact store (Origin Private File System) under "${id}". Paths are relative to the agent artifact root.`,
      parameters: Type.Object({
        path: Type.String({
          description: 'File path, relative to the agent artifact root.',
        }),
        content: Type.String({
          description: 'Full content to write to the file.',
        }),
      }),
      execute: async (_toolCallId, args) => {
        const handle = ctx.opfs ?? (await getOpfsRoot());
        if (handle === undefined || handle === null) {
          throw new Error(
            'No artifact store is available — no Origin Private File System directory was found.',
          );
        }
        const segments = opfsSegments((args as { path: string }).path);
        if (segments.length === 0) {
          throw new Error('A file path is required.');
        }
        const parentSegments = segments.slice(0, -1);
        const file = await (await resolveOpfsDir(handle, id, parentSegments, true)).getFileHandle(
          segments[segments.length - 1],
          { create: true },
        );
        const content = (args as { content: string }).content;
        const writable = await file.createWritable();
        await writable.write(content);
        await writable.close();
        const path = segments.join('/');
        const name = segments[segments.length - 1];
        return {
          ...textBlocks('Wrote file.'),
          details: {
            files: [
              {
                id: path,
                name,
                mimeType: guessMimeType(name),
                size: new Blob([content]).size,
                path,
              },
            ],
          },
        };
      },
    })),
  ];
}

/**
 * The on-demand skill loader. Advertised only when at least one skill is
 * enabled, so a skill-less agent has no dead tool in its toolbox.
 */
export const SKILL_TOOL_DESCRIPTOR: AgentToolDescriptor = {
  id: USE_SKILL_TOOL_ID,
  name: USE_SKILL_TOOL_ID,
  label: 'Use skill',
  description:
    'Load the full instructions for one of the available skills by its exact name. Call this when a task matches a skill description, then follow the returned instructions.',
  group: 'skills',
  requiresEditor: false,
  build: ctx => buildUseSkillTool(ctx.prefix) as AgentTool<any>,
};

export interface BuildAgentToolsOptions {
  editor?: EditorMutationBridge;
  /** Origin-private filesystem root override for artifact tools; defaults to the browser's OPFS root. */
  opfs?: FileSystemDirectoryHandle | null;
  extraTools?: AgentTool<any>[];
  /** Host-injected descriptors (shown in the tools panel and built into the run). */
  extraDescriptors?: AgentToolDescriptor[];
  disabledIds?: string[];
  /** Storage prefix the skill registry should read from. */
  prefix?: string;
}

/** Build the enabled tool instances from a descriptor list. */
export function buildToolsFromDescriptors(
  descriptors: AgentToolDescriptor[],
  options: BuildAgentToolsOptions = {},
): AgentTool<any>[] {
  const { editor, opfs, disabledIds = [], prefix } = options;
  const disabled = new Set(disabledIds);
  const out: AgentTool<any>[] = [];
  for (const descriptor of descriptors) {
    if (disabled.has(descriptor.id)) {
      continue;
    }
    if (descriptor.requiresEditor === true && editor === undefined) {
      continue;
    }
    out.push(descriptor.build({ editor, opfs, prefix }));
  }
  return out;
}

/**
 * Descriptors that are live for the current runtime: the skill loader when
 * skills are enabled, plus every host-injected descriptor (editor tools are
 * host-defined and arrive via `extraDescriptors`).
 */
export function activeToolDescriptors(options: {
  extraDescriptors?: AgentToolDescriptor[];
  hasSkills?: boolean;
}): AgentToolDescriptor[] {
  const { extraDescriptors = [], hasSkills = false } = options;
  return [...(hasSkills ? [SKILL_TOOL_DESCRIPTOR] : []), ...extraDescriptors];
}

/** The active descriptors plus any raw extra tools (e.g. MCP). */
export function buildAgentTools(options: BuildAgentToolsOptions = {}): AgentTool<any>[] {
  const {
    editor,
    opfs,
    extraTools = [],
    extraDescriptors = [],
    disabledIds,
    prefix = DEFAULT_STORAGE_PREFIX,
  } = options;
  const hasSkills = enabledSkillDefinitions(getAgentConfig(prefix)).length > 0;
  return [
    ...buildToolsFromDescriptors(activeToolDescriptors({ extraDescriptors, hasSkills }), {
      editor,
      opfs,
      disabledIds,
      prefix,
    }),
    ...extraTools,
  ];
}

/** Every descriptor the Tools panel should list for the current runtime. */
export function listToolDescriptors(
  extraDescriptors: AgentToolDescriptor[] = [],
  options: { hasSkills?: boolean } = {},
): AgentToolDescriptor[] {
  return [...(options.hasSkills === true ? [SKILL_TOOL_DESCRIPTOR] : []), ...extraDescriptors];
}
