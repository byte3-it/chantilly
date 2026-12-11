// Main component
export { LandingPageBuilder } from './components/LandingPageBuilder'
export type { LandingPageBuilderProps, LandingPageBuilderHandle, LandingPageBuilderLabels } from './components/LandingPageBuilder'

// Rich text editor (headings, bold, italic, lists, links, images → HTML)
export { RichTextEditor } from './components/RichTextEditor/RichTextEditor'
export type { RichTextEditorProps, RichTextEditorLabels } from './components/RichTextEditor/RichTextEditor'

// Renderer
export { LandingPageRenderer } from './components/LandingPageRenderer/LandingPageRenderer'
export type { LandingPageRendererProps } from './components/LandingPageRenderer/LandingPageRenderer'

// Types
export type {
  Block,
  BlockType,
  Project,
  HeadingBlock,
  TextBlock,
  ImageBlock,
  ButtonBlock,
  DividerBlock,
  SpacerBlock,
  CountdownBlock,
  TableBlock,
  ColumnsBlock,
  TailwindTextAlign,
  ProjectSettings,
  DEFAULT_PROJECT_SETTINGS,
} from './types/project'
export type { FileManagerConfig, ImageFile } from './types/fileManager'
export type { CustomBlockDefinition, CustomBlock } from './types/customBlock'
export type { TemplateDefinition } from './types/template'
export { createCustomBlock } from './lib/createCustomBlock'

// Store
export { useBuilderStore } from './store/builderStore'

// Export utils
export { exportToHtml } from './export/exportToHtml'
export { exportProject } from './export/exportProject'

// Lib
export { generateId } from './lib/generateId'
export { createDefaultBlock } from './lib/blockDefaults'
