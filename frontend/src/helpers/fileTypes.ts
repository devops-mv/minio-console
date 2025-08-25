import {
  DocumentIcon,
  PhotoIcon,
  FilmIcon,
  MusicalNoteIcon,
  ArchiveBoxIcon,
  CodeBracketIcon,
  TableCellsIcon,
  DocumentTextIcon,
  PresentationChartBarIcon,
  DocumentChartBarIcon,
  DocumentMagnifyingGlassIcon
} from '@heroicons/vue/24/outline'

export interface FileTypeInfo {
  icon: any
  color: string
  category: string
}

export const getFileTypeInfo = (filename: string): FileTypeInfo => {
  const extension = filename.split('.').pop()?.toLowerCase() || ''
  
  // Image files
  if (['jpg', 'jpeg', 'png', 'gif', 'bmp', 'svg', 'webp', 'ico', 'tiff'].includes(extension)) {
    return {
      icon: PhotoIcon,
      color: 'text-green-500',
      category: 'image'
    }
  }
  
  // Video files
  if (['mp4', 'avi', 'mov', 'wmv', 'flv', 'webm', 'mkv', 'm4v', '3gp'].includes(extension)) {
    return {
      icon: FilmIcon,
      color: 'text-purple-500',
      category: 'video'
    }
  }
  
  // Audio files
  if (['mp3', 'wav', 'flac', 'aac', 'ogg', 'wma', 'm4a'].includes(extension)) {
    return {
      icon: MusicalNoteIcon,
      color: 'text-pink-500',
      category: 'audio'
    }
  }
  
  // Archive files
  if (['zip', 'rar', '7z', 'tar', 'gz', 'bz2', 'xz'].includes(extension)) {
    return {
      icon: ArchiveBoxIcon,
      color: 'text-orange-500',
      category: 'archive'
    }
  }
  
  // Code files
  if (['js', 'ts', 'jsx', 'tsx', 'vue', 'html', 'css', 'scss', 'json', 'xml', 'py', 'java', 'cpp', 'c', 'php', 'rb', 'go', 'rs', 'swift', 'kt'].includes(extension)) {
    return {
      icon: CodeBracketIcon,
      color: 'text-indigo-500',
      category: 'code'
    }
  }
  
  // Spreadsheet files
  if (['xlsx', 'xls', 'csv', 'ods', 'numbers'].includes(extension)) {
    return {
      icon: TableCellsIcon,
      color: 'text-green-600',
      category: 'spreadsheet'
    }
  }
  
  // Word processing files
  if (['docx', 'doc', 'odt', 'rtf', 'txt', 'md'].includes(extension)) {
    return {
      icon: DocumentTextIcon,
      color: 'text-blue-600',
      category: 'document'
    }
  }
  
  // Presentation files
  if (['pptx', 'ppt', 'odp', 'key'].includes(extension)) {
    return {
      icon: PresentationChartBarIcon,
      color: 'text-orange-600',
      category: 'presentation'
    }
  }
  
  // PDF files
  if (['pdf'].includes(extension)) {
    return {
      icon: DocumentChartBarIcon,
      color: 'text-red-500',
      category: 'pdf'
    }
  }
  
  // Database files
  if (['db', 'sqlite', 'sql', 'mdb', 'accdb'].includes(extension)) {
    return {
      icon: DocumentMagnifyingGlassIcon,
      color: 'text-teal-500',
      category: 'database'
    }
  }
  
  // Default document icon
  return {
    icon: DocumentIcon,
    color: 'text-gray-500',
    category: 'document'
  }
}
